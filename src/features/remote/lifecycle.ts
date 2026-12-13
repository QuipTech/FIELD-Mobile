import { onBeforeSignOut } from '@/auth/signOutTasks';
import { endSession, startByFieldId, startSession, type RemoteSession } from './api';
import { closeMedia, connectMedia, currentLink, refreshMedia } from './media';
import { finishRecording } from './recording/controller';
import { endedMessage, formatClock, needsPassword, remoteErrorMessage } from './messages';
import { IDLE, useRemote } from './store';
import { watchSession } from './watcher';

/** The one remote session this phone can have: start it, follow it, and always clean it up. */

let watcher: ReturnType<typeof watchSession> | null = null;
/** Changes on every start and stop, so late responses can be recognised. */
let run = 0;
let interacted = false;

/** Closes the server side. Errors don't matter: the server also drops silent sessions. */
async function release(session: RemoteSession) {
  if (session.status === 'requested' || session.status === 'active') {
    await endSession(session).catch(() => undefined);
  }
  await finishRecording(session);
}

function teardown() {
  run += 1;
  watcher?.stop();
  watcher = null;
  closeMedia();
}

const lasted = (startedAt: number | null) =>
  startedAt ? ` It lasted ${formatClock((Date.now() - startedAt) / 1000)}.` : '';

/** `last`: the server's final word, when it ended the session itself. */
function finish(phase: 'ended' | 'error', message: string, last?: RemoteSession) {
  const { session, machineId, startedAt } = useRemote.getState();
  teardown();
  useRemote.setState({ ...IDLE, phase, message: message + lasted(startedAt), machineId });
  if (last ?? session) void release(last ?? session!);
}

function giveUp(message: string) {
  finish('error', message);
}

function follow(session: RemoteSession) {
  interacted = true;
  useRemote.setState({
    session,
    machineId: session.machineId,
    phase: session.status === 'active' ? 'connecting' : 'waiting',
  });
  if (session.status !== 'active' && session.status !== 'requested') {
    return finish('ended', endedMessage(session), session);
  }
  watcher = watchSession(session, {
    onActive: (active) => {
      const startedAt = Date.parse(active.startedAt ?? '') || Date.now();
      useRemote.setState({ session: active, phase: 'connecting', startedAt });
      connectMedia(active, giveUp);
    },
    onFinished: (last) => finish('ended', endedMessage(last), last),
    takeInteraction: () => {
      const value = interacted;
      interacted = false;
      return value;
    },
  });
}

async function begin(machineId: string | null, request: () => Promise<RemoteSession>) {
  const previous = stopRemote();
  const mine = ++run;
  useRemote.setState({ ...IDLE, phase: 'starting', machineId });
  await previous;
  if (mine !== run) return;
  try {
    const session = await request();
    // Cancelled or left while the request was running.
    if (mine !== run) return void release(session);
    follow(session);
    return session;
  } catch (error) {
    if (mine !== run) return;
    const phase = machineId && needsPassword(error) ? 'password' : 'error';
    useRemote.setState({ phase, message: remoteErrorMessage(error) });
    throw error;
  }
}

/** Failures show on the session screen through the store. */
export async function startOnMachine(machineId: string, password?: string, control = true) {
  const request = () => startSession(machineId, password, control);
  await begin(machineId, request).catch(() => undefined);
}

/** For the connect window: rejects on failure so it can say why and keep what was typed. */
async function connectOrThrow(machineId: string | null, request: () => Promise<RemoteSession>) {
  try {
    return await begin(machineId, request);
  } catch (error) {
    useRemote.setState(IDLE);
    throw error;
  }
}

export const connectToMachine = (machineId: string, password: string, control: boolean) =>
  connectOrThrow(machineId, () => startSession(machineId, password, control));

export const connectByFieldId = (fieldId: string, password: string, control: boolean) =>
  connectOrThrow(null, () => startByFieldId(fieldId, password, control));

/** End, Cancel, leaving the screen and sign-out all come here. */
export async function stopRemote(message?: string) {
  const { session, machineId, phase, startedAt } = useRemote.getState();
  teardown();
  const ended = message
    ? { ...IDLE, phase: 'ended' as const, message: message + lasted(startedAt), machineId }
    : IDLE;
  useRemote.setState(ended);
  if (session && phase !== 'ended' && phase !== 'error') await release(session);
}

/**
 * Redraws a working connection; a lost one gets a fresh connection, e.g. when the tablet shares
 * its screen again.
 */
export function reconnectRemote() {
  const { session } = useRemote.getState();
  if (session?.status !== 'active' || refreshMedia()) return;
  useRemote.setState({ phase: 'connecting', streamUrl: null });
  connectMedia(session, giveUp);
}

/** Sends a control message when the operator's session allows it. */
export function sendControl(message: object) {
  if (!useRemote.getState().controlAllowed) return;
  interacted = true;
  currentLink()?.send(JSON.stringify(message));
}

export const resumeRemote = () => watcher?.checkNow();

onBeforeSignOut(() => stopRemote());
