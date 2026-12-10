import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { http } from '@/lib/http';

/** Remote sessions in a machine's history: who, when, how long, and their recording. */

const status = z.enum(['pending', 'recording', 'completed', 'failed', 'none']).catch('none');

const remoteSession = z.object({
  id: z.string(),
  requesterName: z.string().nullish(),
  startedAt: z.string().nullish(),
  endedAt: z.string().nullish(),
  durationSeconds: z.number().nullish(),
  endReason: z.string().nullish(),
  recordingStatus: status,
  transcriptStatus: status,
});
export type RemoteHistoryItem = z.infer<typeof remoteSession>;

const entry = z.object({ id: z.string(), remoteSession: remoteSession.nullish() });
const PAGE = 20;

const enc = encodeURIComponent;
const base = (machineId: string, sessionId: string) =>
  `/machines/${enc(machineId)}/remote-sessions/${enc(sessionId)}`;

export const remoteHistoryKeys = {
  list: (machineId: string) => ['machines', machineId, 'remote-sessions'] as const,
  transcript: (sessionId: string) => ['remote-transcript', sessionId] as const,
};

export function useRemoteHistory(machineId: string, enabled: boolean) {
  return useQuery({
    queryKey: remoteHistoryKeys.list(machineId),
    enabled,
    staleTime: 0,
    queryFn: async () => {
      const path = `/machines/${enc(machineId)}/history?type=remote_session&limit=${PAGE}&offset=0`;
      const entries = z.array(entry).parse(await http.get(path));
      return entries.flatMap((e) => (e.remoteSession ? [e.remoteSession] : []));
    },
  });
}

const recording = z.object({ url: z.string(), expiresAt: z.string().nullish() });

/** Call right before playing: the link expires, so it is never cached. */
export async function getRecordingUrl(machineId: string, sessionId: string) {
  return recording.parse(await http.get(`${base(machineId, sessionId)}/recording`)).url;
}

const transcript = z.object({
  status: status,
  text: z.string().nullish(),
  error: z.string().nullish(),
});

export function useTranscript(machineId: string, sessionId: string) {
  return useQuery({
    queryKey: remoteHistoryKeys.transcript(sessionId),
    queryFn: async () =>
      transcript.parse(await http.get(`${base(machineId, sessionId)}/transcript`)),
  });
}
