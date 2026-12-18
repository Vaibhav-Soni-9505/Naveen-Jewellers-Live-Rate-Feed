import type { MarketSnapshot } from '../types.js';
import type { MarketDataProvider } from './types.js';

/**
 * Snapshot directly observed on hbjodhpur.com/liverate (2026-12-17 16:14 IST):
 * - GOLD SPOT: Bid 3679.46 / Ask 3679.87 / High 3687.15 / Low 3653.09
 * - SILVER SPOT: Bid 43.26 / Ask 43.30 / High 43.49 / Low 42.34
 * - INR SPOT: Bid 92.29 / Ask 92.30
 * - Benchmark GOLD 995 JDR: 129195
 * - Benchmark SILVER BANK PETI 999.9 JDR: 154031
 */
export const HIMANSHU_OBSERVED_SNAPSHOT: MarketSnapshot = {
  gold: {
    metal: 'XAU',
    bid: 3679.46,
    ask: 3679.87,
    price: 3679.67,
    high: 3687.15,
    low: 3653.09,
    prevClose: 3628.83,
    timestamp: Math.floor(Date.UTC(2026, 11, 17, 10, 44, 9) / 1000),
    source: 'hbjodhpur-observed-snapshot',
  },
  silver: {
    metal: 'XAG',
    bid: 43.26,
    ask: 43.3,
    price: 43.28,
    high: 43.49,
    low: 42.34,
    prevClose: 42.06,
    timestamp: Math.floor(Date.UTC(2026, 11, 17, 10, 44, 9) / 1000),
    source: 'hbjodhpur-observed-snapshot',
  },
  usdInr: 92.3,
  fxSource: 'hbjodhpur-observed-snapshot',
  fetchedAt: '2026-12-17T10:44:09.000Z',
};

export const HIMANSHU_OBSERVED_BENCHMARKS = {
  gold995JdrSell: 129195,
  silver999PetiSell: 154031,
};

export class SnapshotMockProvider implements MarketDataProvider {
  readonly name = 'snapshot-mock';
  private readonly snapshot: MarketSnapshot;

  constructor(snapshot: MarketSnapshot = HIMANSHU_OBSERVED_SNAPSHOT) {
    this.snapshot = snapshot;
  }

  async fetchSnapshot(): Promise<MarketSnapshot> {
    return this.snapshot;
  }
}
