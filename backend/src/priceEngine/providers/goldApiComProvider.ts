import type { MarketSnapshot, MetalCode, SpotQuote } from '../types.js';
import { fetchUsdInr } from './fx.js';
import { formatNetworkError } from './networkError.js';
import { loadSpotCache, saveSpotCache } from './spotCache.js';
import type { MarketDataProvider } from './types.js';

interface GoldApiComResponse {
  currency: string;
  name: string;
  price: number;
  symbol: MetalCode;
  updatedAt: string;
}

interface GoldApiComProviderOptions {
  usdInrOverride?: number;
  cacheTtlMs?: number;
  staleFallbackMs?: number;
  cacheFilePath?: string | false;
}

const METAL_TIMEOUT_MS = 8_000;
const RETRY_DELAYS_MS = [400, 1_200];

/**
 * Free real-time spot provider using https://api.gold-api.com/price/{XAU|XAG}
 * (no API key required) + cached live USD/INR FX with transient-fault tolerance.
 */
export class GoldApiComProvider implements MarketDataProvider {
  readonly name = 'gold-api.com';
  private readonly usdInrOverride?: number;
  private readonly cacheTtlMs: number;
  private readonly staleFallbackMs: number;
  private readonly cacheFilePath?: string | false;
  private cachedSnapshot: MarketSnapshot | null = null;
  private cachedAtMs = 0;
  private lastWarnAtMs = 0;

  constructor(options: GoldApiComProviderOptions = {}) {
    this.usdInrOverride = options.usdInrOverride;
    this.cacheTtlMs = options.cacheTtlMs ?? 3_000;
    this.staleFallbackMs = options.staleFallbackMs ?? 24 * 60 * 60 * 1000;
    this.cacheFilePath = options.cacheFilePath;

    if (this.cacheFilePath !== false) {
      const persisted = loadSpotCache(this.cacheFilePath);
      if (persisted) {
        this.cachedSnapshot = {
          gold: persisted.gold,
          silver: persisted.silver,
          usdInr: this.usdInrOverride && this.usdInrOverride > 0 ? this.usdInrOverride : persisted.usdInr,
          fxSource: persisted.fxSource,
          fetchedAt: persisted.savedAt,
          isStale: true,
        };
      }
    }
  }

  async fetchSnapshot(): Promise<MarketSnapshot> {
    const now = Date.now();
    if (this.cachedSnapshot && !this.cachedSnapshot.isStale && now - this.cachedAtMs < this.cacheTtlMs) {
      return this.cachedSnapshot;
    }

    try {
      const [gold, silver, fx] = await Promise.all([
        this.fetchMetalWithRetry('XAU'),
        this.fetchMetalWithRetry('XAG'),
        fetchUsdInr(this.usdInrOverride),
      ]);

      const snapshot: MarketSnapshot = {
        gold,
        silver,
        usdInr: fx.rate,
        fxSource: fx.source,
        fetchedAt: new Date().toISOString(),
        isStale: false,
      };

      this.cachedSnapshot = snapshot;
      this.cachedAtMs = now;
      if (this.cacheFilePath !== false) {
        saveSpotCache(
          {
            gold: snapshot.gold,
            silver: snapshot.silver,
            usdInr: snapshot.usdInr,
            fxSource: snapshot.fxSource,
            savedAt: snapshot.fetchedAt,
          },
          this.cacheFilePath
        );
      }
      return snapshot;
    } catch (err) {
      const detail = formatNetworkError(err);
      if (
        this.cachedSnapshot &&
        (this.cachedAtMs === 0 || now - this.cachedAtMs <= this.staleFallbackMs)
      ) {
        if (now - this.lastWarnAtMs > 120_000) {
          this.lastWarnAtMs = now;
          console.warn(`Using cached market snapshot after upstream hiccup: ${detail}`);
        }
        return {
          ...this.cachedSnapshot,
          isStale: true,
          staleReason: detail,
        };
      }
      throw new Error(detail, { cause: err });
    }
  }

  private async fetchMetalWithRetry(metal: MetalCode): Promise<SpotQuote> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
      try {
        return await this.fetchMetal(metal);
      } catch (err) {
        lastError = err;
        const delayMs = RETRY_DELAYS_MS[attempt];
        if (typeof delayMs === 'number') {
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
    }
    throw lastError;
  }

  private async fetchMetal(metal: MetalCode): Promise<SpotQuote> {
    const response = await fetch(`https://api.gold-api.com/price/${metal}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(METAL_TIMEOUT_MS),
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`gold-api.com error (${response.status}) for ${metal}: ${body}`);
    }

    const data = (await response.json()) as GoldApiComResponse;
    if (typeof data.price !== 'number' || !Number.isFinite(data.price) || data.price <= 0) {
      throw new Error(`Invalid price returned by gold-api.com for ${metal}`);
    }

    const parsedTs = Date.parse(data.updatedAt);
    const timestamp = Number.isFinite(parsedTs)
      ? Math.floor(parsedTs / 1000)
      : Math.floor(Date.now() / 1000);

    return {
      metal,
      price: data.price,
      bid: data.price,
      ask: data.price,
      timestamp,
      source: 'gold-api.com',
    };
  }
}
