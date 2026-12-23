import { useEffect, useState } from 'react';
import type { LiveRatesPayload, RateItemId } from '../types.ts';

export type StreamConnectionState = 'connecting' | 'live' | 'reconnecting' | 'error';

export interface PricePoint {
  price: number;
  timeLabel: string;
  timestamp?: string;
}

export type RateHistoryMap = Record<RateItemId, PricePoint[]>;

const INITIAL_HISTORY: RateHistoryMap = {
  GOLD_24K_995: [],
  GOLD_22K: [],
  SILVER_999_PETI: [],
};

const MAX_POINTS = 60;
const HEALTH_SYNC_INTERVAL_MS = 10 * 60 * 1000;
const VISIBILITY_SYNC_MIN_GAP_MS = 60 * 1000;

function formatIstTickTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function useLiveRates() {
  const [data, setData] = useState<LiveRatesPayload | null>(null);
  const [history, setHistory] = useState<RateHistoryMap>(INITIAL_HISTORY);
  const [status, setStatus] = useState<StreamConnectionState>('connecting');
  const [tickKey, setTickKey] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const pushPayload = (payload: LiveRatesPayload) => {
      setData(payload);
      setTickKey((k) => k + 1);
      const timeLabel = formatIstTickTime(payload.updatedAt);

      setHistory((prev) => {
        const next: RateHistoryMap = { ...prev };
        for (const item of payload.items) {
          // Prefer genuine server-recorded history ticks when present
          if (Array.isArray(item.history) && item.history.length > 0) {
            next[item.id] = item.history.slice(-MAX_POINTS).map((pt) => ({
              price: pt.price,
              timestamp: pt.timestamp,
              timeLabel: formatIstTickTime(pt.timestamp),
            }));
            continue;
          }

          // Fallback: strictly accumulate genuine live ticks observed in this session
          const series = prev[item.id] ?? [];
          if (payload.feedHealth?.isStale && series.length > 0) {
            next[item.id] = series;
            continue;
          }
          const last = series[series.length - 1];
          if (last && last.timestamp === payload.updatedAt) {
            next[item.id] = series;
          } else {
            next[item.id] = [
              ...series.slice(-(MAX_POINTS - 1)),
              { price: item.sell, timeLabel, timestamp: payload.updatedAt },
            ];
          }
        }
        return next;
      });
    };

    fetch('/api/rates')
      .then(async (res) => {
        if (!res.ok) throw new Error('Unable to load initial rates');
        return (await res.json()) as LiveRatesPayload;
      })
      .then((payload) => {
        if (!active) return;
        pushPayload(payload);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(err instanceof Error ? err.message : 'Network error');
      });

    const source = new EventSource('/api/stream');

    source.onopen = () => {
      if (!active) return;
      setStatus('live');
      setErrorMessage(null);
    };

    source.addEventListener('rates', (event) => {
      if (!active) return;
      try {
        const parsed = JSON.parse((event as MessageEvent).data) as LiveRatesPayload;
        pushPayload(parsed);
        setStatus('live');
        setErrorMessage(null);
      } catch {
        // Ignore malformed event
      }
    });

    source.onerror = () => {
      if (!active) return;
      setStatus('reconnecting');
    };

    // Silent background /health sync while tab stays visibly open (no UI impact)
    let lastHealthSyncAt = Date.now();
    const syncHealthQuietly = () => {
      if (!active || document.visibilityState !== 'visible') return;
      lastHealthSyncAt = Date.now();
      fetch('/health', { cache: 'no-store' }).catch(() => {
        // Ignore silent background sync errors; EventSource handles stream recovery
      });
    };

    const healthTimer = window.setInterval(syncHealthQuietly, HEALTH_SYNC_INTERVAL_MS);
    const onVisibilityChange = () => {
      if (
        active &&
        document.visibilityState === 'visible' &&
        Date.now() - lastHealthSyncAt >= VISIBILITY_SYNC_MIN_GAP_MS
      ) {
        syncHealthQuietly();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(healthTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      source.close();
    };
  }, []);

  return { data, history, status, tickKey, errorMessage };
}
