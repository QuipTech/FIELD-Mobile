import { MediaStream, RTCPeerConnection } from 'react-native-webrtc';
import type { MediaStreamTrack } from 'react-native-webrtc';

import type { SignalingAccess } from './api';
import { negotiate } from './negotiation';

/**
 * One attempt at a WebRTC connection to the tablet. Never log the signaling URL, the SDP or
 * socket events (they carry the URL).
 */

const CONNECT_TIMEOUT_MS = 30_000;
const DISCONNECTED_GRACE_MS = 8_000;

export type PeerEvents = {
  onStream: (stream: MediaStream) => void;
  /** The tablet's video track, for the recorder. */
  onVideoTrack?: (track: { pcId: number; trackId: string }) => void;
  onConnected: () => void;
  /** This link is finished; the caller closes it and may open a new one. */
  onLost: () => void;
};

export type PeerLink = {
  send: (message: string) => void;
  setMicTrack: (track: MediaStreamTrack | null) => Promise<void>;
  /** Video and the control channel are both still up. */
  isHealthy: () => boolean;
  close: () => void;
};

export function openPeerLink(access: SignalingAccess, events: PeerEvents): PeerLink {
  const pc = new RTCPeerConnection({ iceServers: access.iceServers });
  pc.addTransceiver('video', { direction: 'recvonly' });
  const audio = pc.addTransceiver('audio', { direction: 'sendrecv' });
  const channel = pc.createDataChannel('control', { ordered: true });
  const socket = new WebSocket(access.signalingUrl);

  let closed = false;
  let grace: ReturnType<typeof setTimeout> | undefined;
  const lost = () => {
    if (closed) return;
    close();
    events.onLost();
  };
  const deadline = setTimeout(lost, CONNECT_TIMEOUT_MS);
  const stopNegotiating = negotiate(pc, socket, lost);

  pc.addEventListener('track', (event) => {
    if (event.track?.kind !== 'video') return;
    events.onVideoTrack?.({
      pcId: (pc as unknown as { _pcId: number })._pcId,
      trackId: event.track.id,
    });
    // The tablet may send the track without a stream id: wrap it so the viewer still gets one.
    events.onStream(event.streams[0] ?? new MediaStream([event.track]));
  });
  pc.addEventListener('connectionstatechange', () => {
    clearTimeout(grace);
    if (pc.connectionState === 'connected') {
      clearTimeout(deadline);
      events.onConnected();
    } else if (pc.connectionState === 'failed') lost();
    else if (pc.connectionState === 'disconnected') {
      grace = setTimeout(lost, DISCONNECTED_GRACE_MS);
    }
  });

  function close() {
    if (closed) return;
    closed = true;
    stopNegotiating();
    clearTimeout(grace);
    clearTimeout(deadline);
    channel.close();
    socket.close();
    pc.close();
  }

  return {
    send: (message) => {
      if (!closed && channel.readyState === 'open') channel.send(message);
    },
    setMicTrack: (track) => audio.sender.replaceTrack(track),
    isHealthy: () => !closed && pc.connectionState === 'connected' && channel.readyState === 'open',
    close,
  };
}
