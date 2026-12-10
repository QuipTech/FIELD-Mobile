import { toast } from '@/components/Toast/store';
import { completeRecording, uploadRecordingPart, type RemoteSession } from '../api';
import { useRemote } from '../store';
import { nativeRecorder } from './native';
import { MAX_PARTS, nextPartLength } from './parts';

/**
 * The viewer records what it receives and uploads it while the session runs (Portal rules):
 * unattended sessions record by themselves, prompt sessions when the user taps Start recording.
 * Nothing is recorded unless the session's scope allows it.
 */

type VideoTrackRef = { pcId: number; trackId: string };
type Active = {
  session: RemoteSession;
  path: string;
  sent: number;
  part: number;
  failed: boolean;
  timer: ReturnType<typeof setInterval>;
  pumping: Promise<void> | null;
};

const PUMP_MS = 2_000;
const RETRY_DELAYS_MS = [2_000, 4_000, 8_000, 16_000];

let active: Active | null = null;
let track: VideoTrackRef | null = null;
let starting = false;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

useRemote.subscribe((state, previous) => {
  if (state.micOn !== previous.micOn) nativeRecorder()?.setMicEnabled(state.micOn);
});

async function sendPart(a: Active, uri: string) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await uploadRecordingPart(a.session, a.part, uri);
    } catch (error) {
      if (attempt >= RETRY_DELAYS_MS.length) throw error;
      await wait(RETRY_DELAYS_MS[attempt]!);
    }
  }
}

/** Uploads every part that is ready; `finalSize` is set once recording has stopped. */
async function pump(a: Active, finalSize?: number) {
  const native = nativeRecorder();
  if (!native) return;
  try {
    for (;;) {
      const size = finalSize ?? native.size();
      const length = nextPartLength(size - a.sent, finalSize !== undefined);
      if (!length) return;
      if (a.part > MAX_PARTS) throw new Error('too many parts');
      const uri = await native.readRange(a.path, a.sent, length);
      try {
        await sendPart(a, uri);
      } finally {
        native.deleteFile(uri);
      }
      a.sent += length;
      a.part += 1;
    }
  } catch {
    a.failed = true;
    void abandon(a);
  }
}

function schedulePump(a: Active, finalSize?: number) {
  const run = (a.pumping ?? Promise.resolve()).then(() => pump(a, finalSize));
  a.pumping = run;
  return run;
}

/** An upload failed for good, or the encoder stopped: stop recording and say so. */
async function abandon(a: Active) {
  if (active !== a) return;
  clearInterval(a.timer);
  active = null;
  useRemote.setState({ recording: 'failed' });
  toast.show('Recording stopped: it could not be saved.');
  await nativeRecorder()
    ?.stop()
    .catch(() => undefined);
  nativeRecorder()?.deleteFile(a.path);
  void completeRecording(a.session, true).catch(() => undefined);
}

async function begin(session: RemoteSession) {
  const native = nativeRecorder();
  if (!native || !track || active || starting) return;
  starting = true;
  try {
    const path = await native.start(track.pcId, track.trackId);
    native.setMicEnabled(useRemote.getState().micOn);
    const a: Active = {
      session,
      path,
      sent: 0,
      part: 1,
      failed: false,
      pumping: null,
      timer: setInterval(() => {
        if (native.failure()) return void abandon(a);
        void schedulePump(a);
      }, PUMP_MS),
    };
    active = a;
    useRemote.setState({ recording: 'on' });
  } catch {
    useRemote.setState({ recording: 'failed' });
  } finally {
    starting = false;
  }
}

/** The tablet's video arrived (again, after a reconnect). */
export function onVideoTrack(session: RemoteSession, next: VideoTrackRef) {
  track = next;
  if (!session.scope?.record || !nativeRecorder()) return;
  if (active) return nativeRecorder()?.attach(next.pcId, next.trackId);
  if (session.access === 'unattended') void begin(session);
  else if (useRemote.getState().recording === 'unavailable')
    useRemote.setState({ recording: 'off' });
}

/** Start recording, or pause / resume it (prompt sessions). */
export function toggleRecording() {
  const { session, recording } = useRemote.getState();
  const native = nativeRecorder();
  if (!session || !native) return;
  if (recording === 'on') {
    native.pause();
    useRemote.setState({ recording: 'paused' });
  } else if (recording === 'paused') {
    native.resume();
    useRemote.setState({ recording: 'on' });
  } else if (recording === 'off' || recording === 'failed') {
    void begin(session);
  }
}

/**
 * The session ended: upload what is left, then tell the server. With nothing recorded (or a part
 * that failed for good) it is told so, and doesn't wait for a recording.
 */
export async function finishRecording(session: RemoteSession) {
  const a = active;
  active = null;
  track = null;
  const native = nativeRecorder();
  if (!a || !native) {
    await completeRecording(session, true).catch(() => undefined);
    return;
  }
  clearInterval(a.timer);
  const size = await native.stop().catch(() => 0);
  await a.pumping;
  if (size > 0 && !a.failed) await schedulePump(a, size);
  native.deleteFile(a.path);
  await completeRecording(session, a.failed || size === 0 || a.sent < size).catch(() => undefined);
}
