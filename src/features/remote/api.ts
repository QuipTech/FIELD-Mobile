import { z } from 'zod';

import { http } from '@/lib/http';

/** Remote session REST calls. Passwords go in request bodies only and are never kept. */

const enc = encodeURIComponent;

const session = z.object({
  id: z.string(),
  machineId: z.string(),
  status: z.enum(['requested', 'active', 'declined', 'expired', 'cancelled', 'ended']),
  access: z.enum(['prompt', 'unattended']).catch('prompt'),
  scope: z.object({ control: z.boolean(), record: z.boolean() }).partial().nullish(),
  expiresAt: z.string().nullish(),
  endReason: z.string().nullish(),
  startedAt: z.string().nullish(),
  heartbeatSeconds: z.number().positive().catch(15),
});
export type RemoteSession = z.infer<typeof session>;

const connection = z.object({
  signalingUrl: z.string(),
  iceServers: z.array(
    z.object({
      urls: z.union([z.string(), z.array(z.string())]),
      username: z.string().optional(),
      credential: z.string().optional(),
    }),
  ),
  viewerClientId: z.string(),
  controlAllowed: z.boolean(),
  expiresAt: z.string().nullish(),
});
export type SignalingAccess = z.infer<typeof connection>;

type SessionRef = Pick<RemoteSession, 'id' | 'machineId'>;

const base = (machineId: string) => `/machines/${enc(machineId)}/remote-sessions`;
const one = (s: SessionRef) => `${base(s.machineId)}/${enc(s.id)}`;

/** `control: false` is view only. */
export async function startSession(machineId: string, password?: string, control = true) {
  const body = { control, ...(password ? { password } : {}) };
  return session.parse(await http.post(base(machineId), body));
}

export async function startByFieldId(fieldId: string, password: string, control = true) {
  const body = { fieldId, password, control };
  return session.parse(await http.post('/mc/remote-access/connect', body));
}

export const getSession = async (s: SessionRef) => session.parse(await http.get(one(s)));

export const getSignalingAccess = async (s: SessionRef) =>
  connection.parse(await http.post(`${one(s)}/connection`));

export const sendHeartbeat = async (s: SessionRef, interacted: boolean) =>
  session.parse(await http.post(`${one(s)}/heartbeat`, { interacted }, { timeoutMs: 10_000 }));

/** Short timeout: sign-out and leaving the screen must not hang on it. */
export async function endSession(s: SessionRef) {
  await http.post(`${one(s)}/end`, undefined, { timeoutMs: 8_000 });
}

/** One piece of the recording; parts are joined in order into a single WebM file. */
export async function uploadRecordingPart(s: SessionRef, partNumber: number, uri: string) {
  const form = new FormData();
  form.append('part', {
    // The native recorder returns a plain path; React Native's uploader needs a file:// URI.
    uri: uri.includes('://') ? uri : `file://${uri}`,
    name: `part-${partNumber}.webm`,
    type: 'video/webm',
  } as unknown as Blob);
  await http.put(`${one(s)}/recording/parts/${partNumber}`, form, {
    retry: false,
    timeoutMs: 2 * 60_000,
  });
}

/** `failed`: nothing was recorded or an upload failed for good, so the server doesn't wait. */
export async function completeRecording(s: SessionRef, failed: boolean) {
  await http.post(`${one(s)}/recording/complete`, { failed }, { timeoutMs: 8_000 });
}
