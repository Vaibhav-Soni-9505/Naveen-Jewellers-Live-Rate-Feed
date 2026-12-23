import fs from 'node:fs';
import path from 'node:path';
import type { SpotQuote } from '../types.js';

export interface PersistedSpotCache {
  gold: SpotQuote;
  silver: SpotQuote;
  usdInr: number;
  fxSource: string;
  savedAt: string;
}

const DEFAULT_SPOT_CACHE_PATH = path.resolve(process.cwd(), '.cache', 'last-spot.json');

export function loadSpotCache(cacheFilePath: string = DEFAULT_SPOT_CACHE_PATH): PersistedSpotCache | null {
  try {
    if (!fs.existsSync(cacheFilePath)) return null;
    const raw = fs.readFileSync(cacheFilePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedSpotCache>;
    if (
      parsed?.gold &&
      parsed?.silver &&
      typeof parsed.gold.ask === 'number' &&
      parsed.gold.ask > 0 &&
      typeof parsed.silver.ask === 'number' &&
      parsed.silver.ask > 0 &&
      typeof parsed.usdInr === 'number' &&
      parsed.usdInr > 0
    ) {
      return parsed as PersistedSpotCache;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveSpotCache(
  data: PersistedSpotCache,
  cacheFilePath: string = DEFAULT_SPOT_CACHE_PATH
): void {
  try {
    fs.mkdirSync(path.dirname(cacheFilePath), { recursive: true });
    const tmpPath = `${cacheFilePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, cacheFilePath);
  } catch {
    // Non-fatal: disk cache persistence should never crash live streaming
  }
}
