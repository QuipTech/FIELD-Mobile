import { ApiError } from '@/lib/http';
import { getSession, sendHeartbeat, type RemoteSession } from './api';

/**
 * Follows a session on the server: status every 2 s while waiting for the operator, then a
 * heartbeat while active. One request at a time.
 */

const POLL_MS = 2_000;
/** The server drops a session after this long without heartbeats. */
const SILENCE_LIMIT_MS = 60_000;

export type WatchEvents = {
  onActive: (session: RemoteSession) => void;
  onFinished: (session: RemoteSession) => void;
  /** Whether the user did anything since the last heartbeat. */
  takeInteraction: () => boolean;
};

export function watchSession(initial: RemoteSession, events: WatchEvents) {
  let session = initial;
  let stopped = false;
  let busy = false;
  let lastSeen = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const schedule = () => {
    clearTimeout(timer);
    if (stopped) return;
    const delay = session.status === 'active' ? session.heartbeatSeconds * 1000 : POLL_MS;
    timer = setTimeout(() => void check(), delay);
  };

  const apply = (next: RemoteSession) => {
    const was = session.status;
    session = next;
    if (next.status === 'active') {
      if (was !== 'active') events.onActive(next);
    } else if (next.status !== 'requested') finish(next);
  };

  const finish = (last: RemoteSession) => {
    stop();
    events.onFinished(last);
  };

  async function check() {
    if (stopped || busy) return;
    busy = true;
    try {
      const next =
        session.status === 'active'
          ? await sendHeartbeat(session, events.takeInteraction())
          : await getSession(session);
      lastSeen = Date.now();
      if (!stopped) apply(next);
    } catch (error) {
      // 4xx: the server no longer has this session. Anything else may pass.
      const gone = error instanceof ApiError && error.status >= 400 && error.status < 500;
      const silent = session.status === 'active' && Date.now() - lastSeen > SILENCE_LIMIT_MS;
      if (!stopped && (gone || silent)) finish({ ...session, status: 'ended' });
    } finally {
      busy = false;
      schedule();
    }
  }

  function stop() {
    stopped = true;
    clearTimeout(timer);
  }

  if (session.status === 'active') events.onActive(session);
  schedule();

  return {
    stop,
    /** Check now, e.g. when the app returns to the foreground. */
    checkNow: () => void check(),
  };
}
