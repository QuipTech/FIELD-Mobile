import { keyMessage, pointerMessage, typedChange } from '../control';
import { decodePayload, encodePayload, outgoingFrame, parseFrame } from '../signaling';

describe('signaling frames', () => {
  it('round-trips non-ASCII text through base64 of UTF-8', () => {
    const value = { sdp: 'v=0 – Zürich 机 😀' };
    expect(decodePayload(encodePayload(value))).toEqual(value);
    // "é" is two bytes in UTF-8 (C3 A9), plus the JSON quotes.
    expect(encodePayload('é')).toBe('IsOpIg==');
  });

  it('builds outgoing frames and reads incoming ones', () => {
    const sent = JSON.parse(outgoingFrame('SDP_OFFER', { type: 'offer' })) as Record<
      string,
      string
    >;
    expect(sent.action).toBe('SDP_OFFER');
    expect(decodePayload(sent.messagePayload!)).toEqual({ type: 'offer' });
    const received = JSON.stringify({
      messageType: 'ICE_CANDIDATE',
      messagePayload: encodePayload({ candidate: 'c' }),
    });
    expect(parseFrame(received)).toEqual({
      messageType: 'ICE_CANDIDATE',
      payload: { candidate: 'c' },
    });
  });

  it('skips empty and unreadable frames', () => {
    expect(parseFrame('')).toBeNull();
    expect(parseFrame('  ')).toBeNull();
    expect(parseFrame('not json')).toBeNull();
  });
});

describe('control messages', () => {
  it('matches the data channel format', () => {
    expect(pointerMessage('down', { x: 0.42, y: 0.61 })).toEqual({
      v: 1,
      type: 'pointer',
      action: 'down',
      x: 0.42,
      y: 0.61,
      button: 0,
    });
    expect(keyMessage('up', 'Enter')).toMatchObject({ key: 'Enter', code: 'Enter', ctrl: false });
  });

  it('turns edits in the hidden field into backspaces and text', () => {
    expect(typedChange(' ab', ' abc')).toEqual({ removed: 0, added: 'c' });
    expect(typedChange(' abc', ' ab')).toEqual({ removed: 1, added: '' });
    expect(typedChange(' teh', ' the')).toEqual({ removed: 2, added: 'he' });
    expect(typedChange(' ', '')).toEqual({ removed: 1, added: '' });
    expect(typedChange(' 😀', ' ')).toEqual({ removed: 1, added: '' });
  });
});
