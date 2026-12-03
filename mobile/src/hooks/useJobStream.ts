import NetInfo from '@react-native-community/netinfo';
import { useCallback, useEffect, useReducer, useRef } from 'react';
import { AppState } from 'react-native';

import { serverUrl } from '@/api/client';
import { api } from '@/api/endpoints';
import {
  initialJobStreamState,
  isTerminal,
  reduceJobStream,
  type JobStreamState,
} from '@/api/jobEvents';
import { openEventStream, type SSEMessage } from '@/api/sse';

const FLUSH_MS = 120;
const MAX_BACKOFF_MS = 15000;

/**
 * Subscribes to `/api/stream/<jobId>`. The server replays its full event
 * buffer on every connection and sends no event ids, so events are
 * de-duplicated by position: after a reconnect the first N already-applied
 * events are skipped. Disconnects while backgrounded and resumes on foreground.
 */
export function useJobStream(jobId: string): JobStreamState {
  const [state, dispatch] = useReducer(reduceJobStream, initialJobStreamState);
  const processed = useRef(0);
  const pending = useRef<SSEMessage[]>([]);
  const terminal = useRef(false);
  const closeStream = useRef<(() => void) | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const attempts = useRef(0);
  const paused = useRef(false);
  const mounted = useRef(true);

  const flush = useCallback(() => {
    if (pending.current.length === 0) return;
    const events = pending.current;
    pending.current = [];
    dispatch({ type: 'events', events });
  }, []);

  const disconnect = useCallback(() => {
    if (retryTimer.current) {
      clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }
    closeStream.current?.();
    closeStream.current = null;
  }, []);

  const connect = useCallback(() => {
    if (!mounted.current || terminal.current || paused.current) return;
    disconnect();
    let index = 0;
    let url: string;
    try {
      url = serverUrl(`/api/stream/${encodeURIComponent(jobId)}`);
    } catch (e) {
      dispatch({ type: 'phase', phase: 'lost', error: (e as Error).message });
      return;
    }

    const scheduleRetry = () => {
      if (!mounted.current || terminal.current || paused.current) return;
      attempts.current += 1;
      const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** (attempts.current - 1));
      dispatch({ type: 'phase', phase: 'reconnecting', reconnectAttempt: attempts.current });
      retryTimer.current = setTimeout(connect, delay);
    };

    closeStream.current = openEventStream(url, {
      onOpen: () => {
        attempts.current = 0;
        dispatch({ type: 'phase', phase: 'live', reconnectAttempt: 0 });
      },
      onMessage: (message) => {
        const position = index++;
        if (position < processed.current) return;
        processed.current += 1;
        if (message.event === 'complete' || message.event === 'error') terminal.current = true;
        pending.current.push(message);
      },
      onEnd: async ({ reason, status }) => {
        closeStream.current = null;
        flush();
        if (terminal.current || !mounted.current || paused.current) return;
        if (reason === 'http' && status === 404) {
          terminal.current = true;
          dispatch({
            type: 'phase',
            phase: 'lost',
            error: 'This job is no longer known to the server. It may have been restarted; check Test Runs for the saved session.',
          });
          return;
        }
        if (reason === 'closed') {
          // Stream ended without a terminal event; confirm with the status API.
          try {
            const s = await api.jobStatus(jobId);
            if (s.status === 'failed' && !terminal.current) {
              terminal.current = true;
              pending.current.push({ event: 'error', data: JSON.stringify({ message: s.error ?? 'The test run failed.' }) });
              flush();
              return;
            }
          } catch {
            // fall through to retry
          }
        }
        scheduleRetry();
      },
    });
  }, [disconnect, flush, jobId]);

  useEffect(() => {
    mounted.current = true;
    processed.current = 0;
    terminal.current = false;
    attempts.current = 0;
    pending.current = [];
    dispatch({ type: 'reset' });
    connect();

    const flushTimer = setInterval(flush, FLUSH_MS);

    const appSub = AppState.addEventListener('change', (next) => {
      if (terminal.current) return;
      if (next === 'background') {
        paused.current = true;
        disconnect();
        dispatch({ type: 'phase', phase: 'paused' });
      } else if (next === 'active' && paused.current) {
        paused.current = false;
        attempts.current = 0;
        dispatch({ type: 'phase', phase: 'connecting' });
        connect();
      }
    });

    let wasOffline = false;
    const netUnsub = NetInfo.addEventListener((net) => {
      const offline = net.isConnected === false;
      if (offline && !wasOffline) {
        wasOffline = true;
      } else if (!offline && wasOffline) {
        wasOffline = false;
        if (!terminal.current && !paused.current && !closeStream.current) {
          attempts.current = 0;
          connect();
        }
      }
    });

    return () => {
      mounted.current = false;
      clearInterval(flushTimer);
      appSub.remove();
      netUnsub();
      disconnect();
    };
  }, [connect, disconnect, flush, jobId]);

  useEffect(() => {
    // Read the ref, not render state: after a jobId change this render can still
    // carry the previous job's terminal phase and must not close the new stream.
    if (isTerminal(state.phase) && terminal.current) disconnect();
  }, [state.phase, disconnect]);

  return state;
}
