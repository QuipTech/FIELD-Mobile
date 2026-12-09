import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';

import { ApiError, errorMessage, http } from '@/lib/http';
import type { SendFile } from './rules';

/** Files sent to a machine's tablet. */

const path = (machineId: string) => `/machines/${encodeURIComponent(machineId)}/tablet-files`;

const send = z.object({
  id: z.string(),
  sendId: z.string(),
  status: z.enum(['waiting', 'downloading', 'arrived', 'failed']),
  error: z.string().nullish(),
  senderName: z.string().nullish(),
  createdAt: z.string(),
  files: z.array(z.object({ name: z.string(), sizeBytes: z.number() })),
});
export type TabletSend = z.infer<typeof send>;

const sends = z.object({ sends: z.array(send) });

export const inProgress = (list: TabletSend[] | undefined) =>
  !!list?.some((s) => s.status === 'waiting' || s.status === 'downloading');

const POLL_MS = 3_000;

export const tabletKeys = { sends: (id: string) => ['machines', id, 'tablet-files'] as const };

/** Polls every 3 s while a send is on its way (and `active`: the list is on screen). */
export function useTabletSends(machineId: string, active: boolean) {
  return useQuery({
    queryKey: tabletKeys.sends(machineId),
    staleTime: 0,
    enabled: active,
    refetchInterval: (query) => (inProgress(query.state.data) ? POLL_MS : false),
    queryFn: async () => sends.parse(await http.get(path(machineId))).sends,
  });
}

/** `sendId` names one send: a retry reuses it so the files aren't delivered twice. */
export function sendForm(sendId: string, files: SendFile[]) {
  const form = new FormData();
  form.append('sendId', sendId);
  form.append('names', JSON.stringify(files.map((f) => f.name)));
  for (const file of files) {
    // React Native's file part: { uri, name, type }.
    form.append('files', { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
  }
  return form;
}

export function useSendFiles(machineId: string) {
  const client = useQueryClient();
  const [progress, setProgress] = useState(0);
  const mutation = useMutation({
    mutationFn: async ({ sendId, files }: { sendId: string; files: SendFile[] }) => {
      setProgress(0);
      await http.post(path(machineId), sendForm(sendId, files), {
        retry: false,
        timeoutMs: 5 * 60_000,
        onUploadProgress: setProgress,
      });
    },
    onSettled: () => client.invalidateQueries({ queryKey: tabletKeys.sends(machineId) }),
  });
  return { ...mutation, progress };
}

const BY_CODE: Record<string, string> = {
  machine_has_no_tablet: 'This machine has no tablet.',
  tablet_removed: 'The tablet was removed from this machine.',
  tablet_file_too_large: 'A file is over 5 MB.',
  tablet_send_too_large: 'One send can be up to 20 MB in total.',
  tablet_too_many_files: 'Send up to 32 files at a time.',
  tablet_files_invalid: "These files can't be sent. Check their names and that none are empty.",
};

export function sendErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && BY_CODE[error.code]) return BY_CODE[error.code]!;
  return errorMessage(error);
}
