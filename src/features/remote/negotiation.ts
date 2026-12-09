import {
  RTCIceCandidate,
  RTCSessionDescription,
  type RTCPeerConnection,
} from 'react-native-webrtc';

import { log } from '@/lib/log';
import { outgoingFrame, parseFrame } from './signaling';

/** Offer / answer and ICE over the signaling socket. */

const OFFER_RESEND_MS = 3_000;

export function negotiate(pc: RTCPeerConnection, socket: WebSocket, onLost: () => void) {
  const candidates: unknown[] = [];
  const queued: RTCIceCandidate[] = [];
  let answered = false;
  let applied = false;
  let stopped = false;
  let resend: ReturnType<typeof setInterval> | undefined;

  const post = (action: 'SDP_OFFER' | 'ICE_CANDIDATE', payload: unknown) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(outgoingFrame(action, payload));
  };
  /** Repeated until answered: the tablet may join the channel after us. */
  const postOffer = () => {
    const offer = pc.localDescription;
    if (!offer || answered) return;
    post('SDP_OFFER', { type: offer.type, sdp: offer.sdp });
    candidates.forEach((c) => post('ICE_CANDIDATE', c));
  };
  const addCandidate = (c: RTCIceCandidate) => void pc.addIceCandidate(c).catch(() => undefined);

  const receive = async (data: unknown) => {
    const frame = parseFrame(data);
    if (!frame || stopped) return;
    if (frame.messageType === 'SDP_ANSWER' && !answered) {
      answered = true;
      clearInterval(resend);
      const { sdp } = frame.payload as { sdp: string };
      await pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp }));
      applied = true;
      queued.splice(0).forEach(addCandidate);
    } else if (frame.messageType === 'ICE_CANDIDATE') {
      const init = frame.payload as ConstructorParameters<typeof RTCIceCandidate>[0];
      const candidate = new RTCIceCandidate(init);
      if (applied) addCandidate(candidate);
      else queued.push(candidate);
    } else if (frame.messageType === 'GO_AWAY') {
      onLost();
    } else if (frame.messageType === 'STATUS_RESPONSE') {
      const status = frame.payload as { statusCode?: string; errorType?: string } | undefined;
      log('remote', `signaling status ${status?.statusCode ?? '?'} ${status?.errorType ?? ''}`);
    }
  };

  socket.onopen = () => {
    void (async () => {
      await pc.setLocalDescription(await pc.createOffer());
      if (stopped) return;
      postOffer();
      resend = setInterval(postOffer, OFFER_RESEND_MS);
    })().catch(onLost);
  };
  socket.onmessage = (event) => void receive(event.data).catch(onLost);
  // Once answered, media no longer needs the socket.
  socket.onclose = () => {
    if (!answered) onLost();
  };
  pc.addEventListener('icecandidate', (event) => {
    if (!event.candidate) return;
    const candidate = event.candidate.toJSON();
    candidates.push(candidate);
    post('ICE_CANDIDATE', candidate);
  });

  return () => {
    stopped = true;
    clearInterval(resend);
  };
}
