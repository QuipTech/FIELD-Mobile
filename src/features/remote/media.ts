import type { MediaStream } from 'react-native-webrtc';

import { getSignalingAccess, type RemoteSession } from './api';
import { setMic, stopMic } from './mic';
import { openPeerLink, type PeerLink } from './peerLink';
import { onVideoTrack } from './recording/controller';
import { remoteErrorMessage } from './messages';
import { useRemote } from './store';

/** Keeps a peer link open while the session is active, rebuilding it when it drops. */

const MAX_ATTEMPTS = 4;
const RETRY_DELAY_MS = 2_000;

let link: PeerLink | null = null;
let generation = 0;
let attempts = 0;
let retry: ReturnType<typeof setTimeout> | undefined;

export const currentLink = () => link;

export function connectMedia(session: RemoteSession, onGiveUp: (message: string) => void) {
  closeMedia();
  attempts = 0;
  void open(session, generation, onGiveUp);
}

async function open(session: RemoteSession, mine: number, onGiveUp: (message: string) => void) {
  const again = (reason: string) => {
    if (mine !== generation) return;
    link?.close();
    link = null;
    stopMic();
    useRemote.setState({ phase: 'connecting', streamUrl: null });
    attempts += 1;
    if (attempts >= MAX_ATTEMPTS) return onGiveUp(reason);
    retry = setTimeout(() => void open(session, mine, onGiveUp), RETRY_DELAY_MS);
  };
  try {
    // A fresh signed URL for every attempt.
    const access = await getSignalingAccess(session);
    if (mine !== generation) return;
    useRemote.setState({ controlAllowed: access.controlAllowed });
    link = openPeerLink(access, {
      onStream: (stream: MediaStream) => useRemote.setState({ streamUrl: stream.toURL() }),
      onVideoTrack: (t) => onVideoTrack(session, t),
      onConnected: () => {
        attempts = 0;
        useRemote.setState({ phase: 'live' });
      },
      onLost: () => again("Couldn't connect to the tablet's screen."),
    });
  } catch (error) {
    again(remoteErrorMessage(error));
  }
}

/**
 * Redraws the video of a connection that still works. The tablet answers only one offer per
 * session, so replacing a healthy link would leave the phone waiting for an answer that never
 * comes. False when there is no healthy link to keep.
 */
export function refreshMedia() {
  const { streamUrl } = useRemote.getState();
  if (!link?.isHealthy() || !streamUrl) return false;
  const mine = generation;
  useRemote.setState({ streamUrl: null });
  setTimeout(() => {
    if (mine === generation) useRemote.setState({ streamUrl });
  }, 100);
  return true;
}

export const toggleMic = () => setMic(link, !useRemote.getState().micOn);

export function closeMedia() {
  generation += 1;
  clearTimeout(retry);
  stopMic();
  link?.close();
  link = null;
}
