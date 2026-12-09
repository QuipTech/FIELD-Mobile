/** Frames for AWS Kinesis Video signaling: JSON carried as base64 of its UTF-8 bytes. */

export function encodePayload(value: unknown): string {
  const bytes = encodeURIComponent(JSON.stringify(value)).replace(/%([0-9A-F]{2})/g, (_, hex) =>
    String.fromCharCode(parseInt(hex as string, 16)),
  );
  return btoa(bytes);
}

export function decodePayload(base64: string): unknown {
  const escaped = Array.from(
    atob(base64),
    (c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`,
  ).join('');
  return JSON.parse(decodeURIComponent(escaped));
}

export const outgoingFrame = (action: 'SDP_OFFER' | 'ICE_CANDIDATE', payload: unknown) =>
  JSON.stringify({ action, messagePayload: encodePayload(payload) });

export type IncomingFrame = { messageType: string; payload: unknown };

/** null for the empty and unreadable frames the service sends. */
export function parseFrame(data: unknown): IncomingFrame | null {
  if (typeof data !== 'string' || !data.trim()) return null;
  try {
    const frame = JSON.parse(data) as { messageType?: unknown; messagePayload?: unknown };
    if (typeof frame.messageType !== 'string') return null;
    const raw = frame.messagePayload;
    const payload = typeof raw === 'string' && raw ? decodePayload(raw) : undefined;
    return { messageType: frame.messageType, payload };
  } catch {
    return null;
  }
}
