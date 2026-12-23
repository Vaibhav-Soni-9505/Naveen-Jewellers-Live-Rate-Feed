import { GoldApiComProvider } from './goldApiComProvider.js';
import { GoldApiProvider } from './goldApiProvider.js';
import { SnapshotMockProvider } from './mockProvider.js';
import { SiftingProvider } from './siftingProvider.js';
import type { MarketDataProvider } from './types.js';

export type ProviderName = 'gold-api.com' | 'goldapi.io' | 'sifting' | 'snapshot';

export function createMarketProvider(
  preferred?: string,
  env: NodeJS.ProcessEnv = process.env
): MarketDataProvider {
  const mode = (preferred ?? env.MARKET_PROVIDER ?? 'gold-api.com').trim().toLowerCase();
  const usdInrOverrideRaw = env.USD_INR_OVERRIDE?.trim();
  const usdInrOverride = usdInrOverrideRaw ? Number(usdInrOverrideRaw) : undefined;

  if (mode === 'snapshot') {
    return new SnapshotMockProvider();
  }

  if (mode === 'sifting' || mode === 'sifting.io') {
    const apiKey = env.SIFTING_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('SIFTING_API_KEY is required when MARKET_PROVIDER=sifting.');
    }
    return new SiftingProvider({ apiKey, usdInrOverride });
  }

  if (mode === 'goldapi.io') {
    const apiKey = env.GOLDAPI_KEY?.trim();
    if (!apiKey) {
      throw new Error('GOLDAPI_KEY is required when MARKET_PROVIDER=goldapi.io.');
    }
    return new GoldApiProvider({ apiKey, usdInrOverride });
  }

  return new GoldApiComProvider({ usdInrOverride });
}
