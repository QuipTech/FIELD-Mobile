import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { http } from '@/lib/http';
import { machineKeys } from './api';

/** Machine lifecycle (activate / deactivate / archive / sell). */

const enc = encodeURIComponent;

export const LIFECYCLE_STATES = ['registered', 'active', 'archived', 'sold'] as const;
export type LifecycleState = (typeof LIFECYCLE_STATES)[number];
export type LifecycleAction = 'activate' | 'deactivate' | 'archive' | 'reactivate' | 'sell';

const lifecycleEvent = z.object({
  id: z.string(),
  fromState: z.string().nullish(),
  toState: z.string(),
  reason: z.string().nullish(),
  occurredAt: z.string(),
  actorName: z.string().nullish(),
  transferId: z.string().nullish(),
});
export type LifecycleEvent = z.infer<typeof lifecycleEvent>;

const lifecycle = z.object({
  machineId: z.string(),
  lifecycleState: z.string(),
  availableActions: z.array(z.string()).default([]),
  canRequestTransfer: z.boolean().default(false),
  events: z.array(lifecycleEvent).default([]),
});
export type MachineLifecycleInfo = Omit<z.infer<typeof lifecycle>, 'availableActions'> & {
  availableActions: LifecycleAction[];
};

export type LifecycleChangeResult = {
  machineId: string;
  action: LifecycleAction;
  fromState: LifecycleState;
  lifecycleState: LifecycleState;
};

const KNOWN_ACTIONS: readonly string[] = [
  'activate',
  'deactivate',
  'archive',
  'reactivate',
  'sell',
];

export const lifecycleKeys = {
  one: (id: string) => ['machines', id, 'lifecycle'] as const,
  deletion: (id: string) => ['machines', id, 'deletion-check'] as const,
};

/** State, the actions this user may take (empty without `machine.lifecycle`) and the timeline. */
export function useLifecycle(id: string | undefined) {
  return useQuery({
    queryKey: lifecycleKeys.one(id ?? ''),
    enabled: !!id,
    staleTime: 0,
    queryFn: async (): Promise<MachineLifecycleInfo> => {
      const res = lifecycle.parse(await http.get(`/machines/${enc(id!)}/lifecycle`));
      return {
        ...res,
        availableActions: res.availableActions.filter((a): a is LifecycleAction =>
          KNOWN_ACTIONS.includes(a),
        ),
      };
    },
  });
}

/** Runs a lifecycle action, then reloads the lifecycle, the machine and the fleet. */
export function useLifecycleAction(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ action, reason }: { action: LifecycleAction; reason?: string }) =>
      http.post<LifecycleChangeResult>(
        `/machines/${enc(id)}/lifecycle`,
        { action, ...(reason?.trim() && { reason: reason.trim() }) },
        { retry: false },
      ),
    // 409 means the state moved under us: reloading shows the real state either way.
    onSettled: () => client.invalidateQueries({ queryKey: machineKeys.all }),
  });
}

// ── Deletion ─────────────────────────────────────────────────────────────

export type DeletionBlocker =
  | 'needs_deactivation'
  | 'sold'
  | 'open_cases'
  | 'pending_transfer'
  | 'awaiting_final_invoice'
  | 'unpaid_invoices'
  | 'final_charge_due';

const deletionCheck = z.object({
  canDelete: z.boolean(),
  blocker: z.string().nullable(),
  message: z.string().nullable(),
});
export type DeletionCheck = Omit<z.infer<typeof deletionCheck>, 'blocker'> & {
  blocker: DeletionBlocker | null;
};
const asCheck = (raw: unknown): DeletionCheck => deletionCheck.parse(raw) as DeletionCheck;

export function useDeletionCheck(id: string) {
  return useQuery({
    queryKey: lifecycleKeys.deletion(id),
    staleTime: 0,
    gcTime: 0,
    queryFn: async () => asCheck(await http.get(`/machines/${enc(id)}/deletion-check`)),
  });
}

/** Soft-deletes the machine (204). 409 when something changed since the check. */
export function useDeleteMachine(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) =>
      http.request(`/machines/${enc(id)}`, { method: 'DELETE', body: { reason }, retry: false }),
    onSuccess: () => client.invalidateQueries({ queryKey: machineKeys.all }),
  });
}
