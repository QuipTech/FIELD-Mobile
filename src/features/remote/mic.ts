import { mediaDevices, type MediaStream } from 'react-native-webrtc';

import { explainPermissionDenied } from '@/lib/permissionPrompts';
import type { PeerLink } from './peerLink';
import { useRemote } from './store';

/** The microphone is opened (and permission asked) only when the user turns it on. */

let stream: MediaStream | null = null;
let request = 0;

export async function setMic(link: PeerLink | null, on: boolean) {
  stopMic();
  if (!on) {
    await link?.setMicTrack(null);
    return;
  }
  if (!link) return;
  const mine = request;
  try {
    const next = await mediaDevices.getUserMedia({ audio: true });
    // Turned off, reconnected or ended while the permission prompt was up.
    if (mine !== request) return release(next);
    stream = next;
    await link.setMicTrack(next.getAudioTracks()[0] ?? null);
    useRemote.setState({ micOn: true });
  } catch {
    stopMic();
    explainPermissionDenied('microphone');
  }
}

function release(target: MediaStream) {
  target.getTracks().forEach((track) => track.stop());
  target.release();
}

export function stopMic() {
  request += 1;
  if (stream) release(stream);
  stream = null;
  useRemote.setState({ micOn: false });
}
