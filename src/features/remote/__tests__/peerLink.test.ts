import { openPeerLink } from '../peerLink';
import { decodePayload, encodePayload } from '../signaling';

type Listener = (event: unknown) => void;

const mockPeers: MockPeer[] = [];
class MockPeer {
  connectionState = 'new';
  localDescription: { type: string; sdp: string } | null = null;
  listeners: Record<string, Listener> = {};
  addTransceiver = jest.fn(() => ({ sender: { replaceTrack: jest.fn() } }));
  createDataChannel = jest.fn(() => ({ readyState: 'open', send: jest.fn(), close: jest.fn() }));
  createOffer = jest.fn(async () => ({ type: 'offer', sdp: 'offer-sdp' }));
  setLocalDescription = jest.fn(async (d: { type: string; sdp: string }) => {
    this.localDescription = d;
  });
  setRemoteDescription = jest.fn(async () => undefined);
  addIceCandidate = jest.fn(async () => undefined);
  addEventListener = (name: string, listener: Listener) => (this.listeners[name] = listener);
  close = jest.fn();
  constructor() {
    mockPeers.push(this);
  }
  state(next: string) {
    this.connectionState = next;
    this.listeners.connectionstatechange?.({});
  }
}
jest.mock('react-native-webrtc', () => ({
  RTCPeerConnection: function () {
    return new MockPeer();
  },
  RTCIceCandidate: function (init: object) {
    return init;
  },
  RTCSessionDescription: function (init: object) {
    return init;
  },
}));

class MockSocket {
  static OPEN = 1;
  static last: MockSocket;
  readyState = 1;
  sent: { action: string }[] = [];
  onopen?: () => void;
  onmessage?: (event: { data: string }) => void;
  onclose?: () => void;
  constructor(public url: string) {
    MockSocket.last = this;
  }
  send = (data: string) => this.sent.push(JSON.parse(data) as { action: string });
  close = jest.fn();
  receive(messageType: string, payload: object) {
    this.onmessage?.({
      data: JSON.stringify({ messageType, messagePayload: encodePayload(payload) }),
    });
  }
}

const access = {
  signalingUrl: 'wss://signal.test/?X-Amz-Signature=abc%2F1',
  iceServers: [],
  viewerClientId: 'v',
  controlAllowed: true,
};
const events = () => ({ onStream: jest.fn(), onConnected: jest.fn(), onLost: jest.fn() });
const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);
const actions = () => MockSocket.last.sent.map((f) => f.action);

beforeAll(() => {
  globalThis.WebSocket = MockSocket as unknown as typeof WebSocket;
});
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function opened(handlers = events()) {
  openPeerLink(access, handlers);
  const socket = MockSocket.last;
  const pc = mockPeers[mockPeers.length - 1]!;
  socket.onopen?.();
  await wait(0);
  return { socket, pc, handlers };
}

describe('peer link', () => {
  it('uses the URL as given and resends the offer and candidates until answered', async () => {
    const { socket, pc } = await opened();
    expect(socket.url).toBe(access.signalingUrl);
    pc.listeners.icecandidate?.({ candidate: { toJSON: () => ({ candidate: 'a' }) } });
    await wait(3_000);
    expect(actions()).toEqual(['SDP_OFFER', 'ICE_CANDIDATE', 'SDP_OFFER', 'ICE_CANDIDATE']);
    socket.receive('SDP_ANSWER', { type: 'answer', sdp: 'x' });
    await wait(9_000);
    expect(actions()).toHaveLength(4);
    expect(decodePayload((socket.sent[0] as never)['messagePayload'])).toEqual({
      type: 'offer',
      sdp: 'offer-sdp',
    });
  });

  it('queues candidates until the answer and applies only the first answer', async () => {
    const { socket, pc } = await opened();
    socket.receive('ICE_CANDIDATE', { candidate: 'early' });
    expect(pc.addIceCandidate).not.toHaveBeenCalled();
    socket.receive('SDP_ANSWER', { sdp: 'one' });
    socket.receive('SDP_ANSWER', { sdp: 'two' });
    await wait(0);
    expect(pc.setRemoteDescription).toHaveBeenCalledTimes(1);
    expect(pc.addIceCandidate).toHaveBeenCalledWith({ candidate: 'early' });
  });

  it('gives up after 8 s disconnected, but not if it recovers', async () => {
    const { pc, handlers } = await opened();
    pc.state('connected');
    pc.state('disconnected');
    await wait(5_000);
    pc.state('connected');
    await wait(10_000);
    expect(handlers.onLost).not.toHaveBeenCalled();
    pc.state('disconnected');
    await wait(8_000);
    expect(handlers.onLost).toHaveBeenCalledTimes(1);
    expect(pc.close).toHaveBeenCalled();
  });

  it('is lost on GO_AWAY', async () => {
    const { socket, handlers } = await opened();
    socket.receive('GO_AWAY', {});
    await wait(0);
    expect(handlers.onLost).toHaveBeenCalledTimes(1);
  });
});
