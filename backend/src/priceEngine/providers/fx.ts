import { formatNetworkError } from './networkError.js';

export interface FxQuote {
  rate: number;
  source: string;
}

const DEFAULT_FX_CACHE_TTL_MS = 5 * 60 * 1000;
const FX_TIMEOUT_MS = 6_000;

let cachedFx: FxQuote | null = null;
let cachedAtMs = 0;

/**
 * Fetches live intraday USD/INR exchange rate from Yahoo Finance (`INR=X`) first,
 * falling back to open.er-api.com -> frankfurter.app -> cached stale FX,
 * with configurable cache TTL to keep external calls light.
 */
export async function fetchUsdInr(
  override?: number,
  cacheTtlMs: number = DEFAULT_FX_CACHE_TTL_MS
): Promise<FxQuote> {
  if (override && override > 0) {
    return { rate: override, source: 'env-override' };
  }

  const now = Date.now();
  if (cachedFx && now - cachedAtMs < cacheTtlMs) {
    return cachedFx;
  }

  const failures: string[] = [];

  try {
    const yahooRes = await fetch(
      'https://query1.finance.yahoo.com/v8/finance/chart/INR=X?interval=1m&range=1d',
      {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Mozilla/5.0 (compatible; NaveenJewellersDesk/1.0)',
        },
        signal: AbortSignal.timeout(FX_TIMEOUT_MS),
      }
    );
    if (yahooRes.ok) {
      const yahooJson = (await yahooRes.json()) as {
        chart?: { result?: Array<{ meta?: { regularMarketPrice?: number } }> };
      };
      const price = yahooJson.chart?.result?.[0]?.meta?.regularMarketPrice;
      if (typeof price === 'number' && Number.isFinite(price) && price >= 50 && price <= 150) {
        cachedFx = { rate: price, source: 'yahoo-inrx' };
        cachedAtMs = now;
        return cachedFx;
      }
      failures.push('yahoo-inrx: invalid INR price');
    } else {
      failures.push(`yahoo-inrx: HTTP ${yahooRes.status}`);
    }
  } catch (err) {
    failures.push(`yahoo-inrx: ${formatNetworkError(err)}`);
  }

  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(FX_TIMEOUT_MS),
    });
    if (res.ok) {
      const json = (await res.json()) as { rates?: { INR?: number } };
      if (json.rates?.INR && json.rates.INR > 0) {
        cachedFx = { rate: json.rates.INR, source: 'open.er-api.com' };
        cachedAtMs = now;
        return cachedFx;
      }
      failures.push('open.er-api.com: invalid INR payload');
    } else {
      failures.push(`open.er-api.com: HTTP ${res.status}`);
    }
  } catch (err) {
    failures.push(`open.er-api.com: ${formatNetworkError(err)}`);
  }

  try {
    const fallbackRes = await fetch('https://api.frankfurter.app/latest?from=USD&to=INR', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(FX_TIMEOUT_MS),
    });
    if (fallbackRes.ok) {
      const fallbackJson = (await fallbackRes.json()) as { rates?: { INR?: number } };
      if (fallbackJson.rates?.INR && fallbackJson.rates.INR > 0) {
        cachedFx = { rate: fallbackJson.rates.INR, source: 'frankfurter.app' };
        cachedAtMs = now;
        return cachedFx;
      }
      failures.push('frankfurter.app: invalid INR payload');
    } else {
      failures.push(`frankfurter.app: HTTP ${fallbackRes.status}`);
    }
  } catch (err) {
    failures.push(`frankfurter.app: ${formatNetworkError(err)}`);
  }

  if (cachedFx) {
    return cachedFx;
  }

  throw new Error(`Failed to fetch USD/INR FX rate (${failures.join(' | ')})`);
}
