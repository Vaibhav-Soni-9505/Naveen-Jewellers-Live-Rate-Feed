import type { MarketSnapshot } from '../types.js';

export interface MarketDataProvider {
  readonly name: string;
  fetchSnapshot(): Promise<MarketSnapshot>;
}
