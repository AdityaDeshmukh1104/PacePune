import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchLivePmpmlBuses } from '../utils/osmRouting';

const POLL_MS = 5_000;
const MAX_RETRY_MS = 30_000;
const EMPTY_FEED = { ok: false, vehicles: [], totalCount: 0, feedTime: 0 };
const OFFLINE = { ...EMPTY_FEED, source: 'offline', loading: false, error: 'Live bus feed reconnecting…' };

export function useLiveBusFeed() {
  const [feed, setFeed] = useState({ ...EMPTY_FEED, loading: true, source: 'connecting', error: '' });
  const retryRef = useRef(null);
  const retry = useCallback(() => retryRef.current?.(), []);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    let timer;
    let failures = 0;

    function stopTimer() {
      clearTimeout(timer);
      timer = undefined;
    }

    async function refresh() {
      stopTimer();
      if (!active || inFlight || document.hidden) return;
      if (!navigator.onLine) {
        setFeed(OFFLINE);
        return;
      }

      inFlight = true;
      try {
        const result = await fetchLivePmpmlBuses();
        if (!active || !navigator.onLine) return;
        failures = result.ok ? 0 : failures + 1;
        setFeed((previous) => result.ok && previous.ok && result.feedTime <= previous.feedTime ?
          previous : { ...result, loading: false });
      } finally {
        inFlight = false;
        if (active && !document.hidden && navigator.onLine) {
          const delay = Math.min(MAX_RETRY_MS, POLL_MS * 2 ** Math.min(failures, 3));
          timer = setTimeout(refresh, delay + Math.random() * 1000);
        }
      }
    }

    function handleOffline() {
      stopTimer();
      setFeed(OFFLINE);
    }

    function handleVisibility() {
      if (document.hidden) stopTimer();
      else refresh();
    }

    retryRef.current = refresh;
    refresh();
    window.addEventListener('online', refresh);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      retryRef.current = null;
      stopTimer();
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return { feed, retry };
}
