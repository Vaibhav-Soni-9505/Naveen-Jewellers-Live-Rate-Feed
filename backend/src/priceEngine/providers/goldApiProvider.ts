import type { MarketSnapshot, MetalCode, SpotQuote } from '../types.js';
import { fetchUsdInr } from './fx.js';
import type { MarketDataProvider } from './types.js';

interface GoldApiResponse {
  timestamp: number;
  metal: MetalCode;
  currency: string;
  price: number;
  ask?: number;
  bid?: number;
  high_price?: number;
  low_price?: number;
  prev_close_price?: number;
  error?: string;
}

interface GoldApiProviderOptions {
  apiKey: string;
  usdInrOverride?: number;
  cacheTtlMs?: number;
}

/**
 * Fetches live XAU/USD and XAG/USD spot prices from GoldAPI.io
 * and USD/INR FX rate from open.er-api.com (with Frankfurter fallback).
 */
export class GoldApiProvider implements MarketDataProvider {
  readonly name = 'goldapi.io';
  private readonly apiKey: string;
  private readonly usdInrOverride?: number;
  private readonly cacheTtlMs: number;
  private cachedSnapshot: MarketSnapshot | null = null;
  private cachedAtMs = 0;

  constructor(options: GoldApiProviderOptions) {
    if (!options.apiKey) {
      throw new Error('GOLDAPI_KEY is required for GoldApiProvider.');
    }
    this.apiKey = options.apiKey;
    this.usdInrOverride = options.usdInrOverride;
    this.cacheTtlMs = options.cacheTtlMs ?? 15_000;
  }

  async fetchSnapshot(): Promise<MarketSnapshot> {
    const now = Date.now();
    if (this.cachedSnapshot && now - this.cachedAtMs < this.cacheTtlMs) {
      return this.cachedSnapshot;
    }

    const [gold, silver, fx] = await Promise.all([
      this.fetchMetal('XAU'),
      this.fetchMetal('XAG'),
      fetchUsdInr(this.usdInrOverride),
    ]);

    const snapshot: MarketSnapshot = {
      gold,
      silver,
      usdInr: fx.rate,
      fxSource: fx.source,
      fetchedAt: new Date().toISOString(),
    };

    this.cachedSnapshot = snapshot;
    this.cachedAtMs = now;
    return snapshot;
  }

  private async fetchMetal(metal: MetalCode): Promise<SpotQuote> {
    const url = `https://www.goldapi.io/api/${metal}/USD`;
    const response = await fetch(url, {
      headers: {
        'x-access-token': this.apiKey,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`GoldAPI error (${response.status}) for ${metal}/USD: ${body}`);
    }

    const data = (await response.json()) as GoldApiResponse;
    if (data.error) {
      throw new Error(`GoldAPI returned error for ${metal}/USD: ${data.error}`);
    }

    return {
      metal,
      price: data.price,
      ask: data.ask ?? data.price,
      bid: data.bid ?? data.price,
      high: data.high_price,
      low: data.low_price,
      prevClose: data.prev_close_price,
      timestamp: data.timestamp,
      source: 'goldapi.io',
    };
  }
}
