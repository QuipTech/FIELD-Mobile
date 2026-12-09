import { create } from 'zustand';

import type { RemoteSession } from './api';

export type RemotePhase =
  | 'idle'
  | 'starting'
  | 'password' // the tablet wants its password
  | 'waiting' // waiting for the operator to allow
  | 'connecting'
  | 'live'
  | 'ended'
  | 'error';

export type RemoteState = {
  phase: RemotePhase;
  machineId: string | null;
  session: RemoteSession | null;
  streamUrl: string | null;
  controlAllowed: boolean;
  micOn: boolean;
  message: string | null;
  /** When the session became active (ms), for the timer. */
  startedAt: number | null;
};

export const IDLE: RemoteState = {
  phase: 'idle',
  machineId: null,
  session: null,
  streamUrl: null,
  controlAllowed: false,
  micOn: false,
  message: null,
  startedAt: null,
};

export const useRemote = create<RemoteState>(() => IDLE);
