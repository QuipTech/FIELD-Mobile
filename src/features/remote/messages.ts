import { ApiError, errorMessage } from '@/lib/http';
import type { RemoteSession } from './api';

const BY_CODE: Record<string, string> = {
  remote_password_required: 'Enter the tablet password.',
  remote_tablet_offline: 'The tablet is offline. Check it is switched on and connected.',
  remote_session_busy: 'Someone else is already in a remote session with this tablet.',
  tablet_not_assigned: 'No tablet is assigned to this machine.',
  remote_support_unavailable: 'Remote support is unavailable right now. Try again shortly.',
};

export function remoteErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.code && BY_CODE[error.code]) return BY_CODE[error.code]!;
  return errorMessage(error);
}

export const needsPassword = (error: unknown) =>
  error instanceof ApiError && error.status === 400 && error.code === 'remote_password_required';

const END_REASONS: Record<string, string> = {
  portal_ended: 'You ended the session.',
  tablet_ended: 'Ended on the tablet.',
  inactive: 'Ended after 10 minutes without activity.',
  viewer_lost: 'This phone stopped responding.',
  tablet_lost: 'The tablet stopped responding.',
  unpaired: 'The tablet was disconnected.',
  max_duration: 'Reached the 4-hour limit.',
};

export function endedMessage(session: Pick<RemoteSession, 'status' | 'endReason'>): string {
  if (session.status === 'declined') return 'The operator declined the request.';
  if (session.status === 'expired') return 'The request expired before it was allowed.';
  if (session.status === 'cancelled') return 'The request was cancelled.';
  return END_REASONS[session.endReason ?? ''] ?? 'The remote session has ended.';
}

/** 125 → "2:05", 3725 → "1:02:05". */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = pad(total % 60);
  return hours ? `${hours}:${pad(minutes)}:${rest}` : `${minutes}:${rest}`;
}
