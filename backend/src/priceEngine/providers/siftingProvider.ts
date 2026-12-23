import WebSocket from 'ws';
import type { MarketSnapshot, MetalCode, SpotQuote } from '../types.js';
import { fetchUsdInr } from './fx.js';
import { formatNetworkError } from './networkError.js';
import { loadSpotCache, saveSpotCache } from './spotCache.js';
import type { MarketDataProvider } from './types.js';

export interface SiftingTickMessage {
  f?: string;
  s?: string;
  p?: number;
  b?: number;
  a?: number;
  t?: number;
}

export interface MinimalWebSocket {
  readyState: number;
  send(data: string): void;
  close(): void;
  on(event: 'open', listener: () => void): this;
  on(event: 'message', listener: (data: WebSocket.RawData) => void): this;
  on(event: 'close', listener: (code: number, reason: Buffer) => void): this;
  on(event: 'error', listener: (err: Error) => void): this;
  removeAllListeners?(): this;
}

export interface SiftingProviderOptions {
  apiKey: string;
  usdInrOverride?: number;
  wsUrlBase?: string;
  cacheFilePath?: string;
  reconnectDelayMs?: number;
  fxFallbackIntervalMs?: number;
  staleAfterMs?: number;
  wsFactory?: (url: string) => MinimalWebSocket;
  fxFetcher?: (override?: number, cacheTtlMs?: number) => Promise<{ rate: number; source: string }>;
}

const DEFAULT_WS_BASE = 'wss://stream.sifting.io/ws/v1';
const DEFAULT_RECONNECT_DELAY_MS = 3_000;
const DEFAULT_WS_PING_INTERVAL_MS = 30_000;
const DEFAULT_FX_FALLBACK_INTERVAL_MS = 60_000;
const DEFAULT_STALE_AFTER_MS = 120_000;
const PERSIST_DEBOUNCE_MS = 2_500;

function validPositive(val: unknown): number | undefined {
  return typeof val === 'number' && Number.isFinite(val) && val > 0 ? val : undefined;
}

/**
 * Single persistent WebSocket market feed for Sifting.io (`XAUUSD`, `XAGUSD`, `USDINR`),
 * with 3-second auto-reconnect, 60-second USD/INR REST fallback, and disk snapshot persistence
 * so weekend closures and restarts never emit ₹0 rates.
 */
export class SiftingProvider implements MarketDataProvider {
  readonly name = 'sifting.io';

  private readonly apiKey: string;
  private readonly usdInrOverride?: number;
  private readonly wsUrlBase: string;
  private readonly cacheFilePath?: string;
  private readonly reconnectDelayMs: number;
  private readonly fxFallbackIntervalMs: number;
  private readonly staleAfterMs: number;
  private readonly wsFactory: (url: string) => MinimalWebSocket;
  private readonly fxFetcher: (
    override?: number,
    cacheTtlMs?: number
  ) => Promise<{ rate: number; source: string }>;

  private socket: MinimalWebSocket | null = null;
  private stopped = true;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private pingTimer: NodeJS.Timeout | null = null;
  private fxFallbackTimer: NodeJS.Timeout | null = null;
  private persistTimer: NodeJS.Timeout | null = null;
  private onTickCallback: (() => void) | null = null;

  private goldQuote: SpotQuote | null = null;
  private silverQuote: SpotQuote | null = null;
  private usdInrRate: number | null = null;
  private fxSource = 'sifting.io';
  private lastTickAtMs = 0;
  private lastFxTickAtMs = 0;
  private lastDisconnectReason: string | null = null;
  private lastErrorLogAtMs = 0;

  constructor(options: SiftingProviderOptions) {
    if (!options.apiKey?.trim()) {
      throw new Error('SIFTING_API_KEY is required for SiftingProvider.');
    }
    this.apiKey = options.apiKey.trim();
    this.usdInrOverride = options.usdInrOverride;
    this.wsUrlBase = options.wsUrlBase ?? DEFAULT_WS_BASE;
    this.cacheFilePath = options.cacheFilePath;
    this.reconnectDelayMs = options.reconnectDelayMs ?? DEFAULT_RECONNECT_DELAY_MS;
    this.fxFallbackIntervalMs = options.fxFallbackIntervalMs ?? DEFAULT_FX_FALLBACK_INTERVAL_MS;
    this.staleAfterMs = options.staleAfterMs ?? DEFAULT_STALE_AFTER_MS;
    this.wsFactory = options.wsFactory ?? ((url) => new WebSocket(url) as unknown as MinimalWebSocket);
    this.fxFetcher = options.fxFetcher ?? fetchUsdInr;

    if (this.usdInrOverride && this.usdInrOverride > 0) {
      this.usdInrRate = this.usdInrOverride;
      this.fxSource = 'env-override';
    }

    const persisted = loadSpotCache(this.cacheFilePath);
    if (persisted) {
      this.goldQuote = persisted.gold;
      this.silverQuote = persisted.silver;
      if (!this.usdInrRate) {
        this.usdInrRate = persisted.usdInr;
        this.fxSource = persisted.fxSource;
      }
    }
  }

  startStream(onTick: () => void): void {
    this.onTickCallback = onTick;
    if (!this.stopped && (this.socket || this.reconnectTimer)) {
      return;
    }
    this.stopped = false;

    void this.ensureUsdInrFallback();
    if (!this.fxFallbackTimer) {
      this.fxFallbackTimer = setInterval(() => {
        void this.ensureUsdInrFallback();
      }, this.fxFallbackIntervalMs);
    }

    this.connectWebSocket();
  }

  stopStream(): void {
    this.stopped = true;
    this.onTickCallback = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.fxFallbackTimer) {
      clearInterval(this.fxFallbackTimer);
      this.fxFallbackTimer = null;
    }
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    this.flushSpotCacheNow();

    if (this.socket) {
      try {
        this.socket.removeAllListeners?.();
        this.socket.close();
      } catch {
        // Ignore close errors during shutdown
      }
      this.socket = null;
    }
  }

  async fetchSnapshot(): Promise<MarketSnapshot> {
    if (!this.usdInrRate) {
      await this.ensureUsdInrFallback();
    }

    if (!this.goldQuote || !this.silverQuote || !this.usdInrRate) {
      throw new Error(
        this.lastDisconnectReason
          ? `Waiting for initial Sifting.io WebSocket tick (${this.lastDisconnectReason})`
          : 'Waiting for initial Sifting.io WebSocket tick (XAUUSD/XAGUSD).'
      );
    }

    const nowMs = Date.now();
    const socketOpen = this.socket?.readyState === 1;
    const hasRecentTick =
      this.lastTickAtMs > 0 && nowMs - this.lastTickAtMs <= this.staleAfterMs;
    const isStale = !socketOpen && !hasRecentTick;

    return {
      gold: { ...this.goldQuote },
      silver: { ...this.silverQuote },
      usdInr: this.usdInrRate,
      fxSource: this.fxSource,
      fetchedAt:
        this.lastTickAtMs > 0 ? new Date(this.lastTickAtMs).toISOString() : new Date().toISOString(),
      isStale,
      ...(isStale && this.lastDisconnectReason ? { staleReason: this.lastDisconnectReason } : {}),
    };
  }

  private connectWebSocket(): void {
    if (this.stopped || this.socket) return;

    const url = `${this.wsUrlBase}?key=${encodeURIComponent(this.apiKey)}`;
    const ws = this.wsFactory(url);
    this.socket = ws;

    ws.on('open', () => {
      if (this.socket !== ws || this.stopped) return;
      this.lastDisconnectReason = null;

      ws.send(
        JSON.stringify({
          op: 'subscribe',
          product: 'com',
          symbols: ['XAUUSD', 'XAGUSD'],
        })
      );
      ws.send(
        JSON.stringify({
          op: 'subscribe',
          product: 'fx',
          symbols: ['USDINR'],
        })
      );

      if (this.pingTimer) {
        clearInterval(this.pingTimer);
      }
      this.pingTimer = setInterval(() => {
        if (this.socket === ws && ws.readyState === 1) {
          try {
            ws.send(JSON.stringify({ op: 'ping' }));
          } catch {
            // Handled by error/close events
          }
        }
      }, DEFAULT_WS_PING_INTERVAL_MS);
    });

    ws.on('message', (rawData) => {
      if (this.socket !== ws || this.stopped) return;
      this.handleRawMessage(rawData);
    });

    ws.on('error', (err) => {
      if (this.socket !== ws || this.stopped) return;
      const reason = formatNetworkError(err);
      this.lastDisconnectReason = reason;
      this.logDisconnectThrottled(`Sifting.io WebSocket error: ${reason}`);
      this.cleanupAndScheduleReconnect(ws);
    });

    ws.on('close', (code, rawReason) => {
      if (this.socket !== ws || this.stopped) return;
      const reasonText = rawReason ? rawReason.toString().trim() : '';
      const detail =
        this.lastDisconnectReason ??
        (reasonText ? `code ${code}: ${reasonText}` : `WebSocket closed (code ${code})`);
      this.lastDisconnectReason = detail;
      this.logDisconnectThrottled(
        `Sifting.io WebSocket closed (${detail}); retrying in ${this.reconnectDelayMs / 1000}s`
      );
      this.cleanupAndScheduleReconnect(ws);
    });
  }

  private cleanupAndScheduleReconnect(closedSocket: MinimalWebSocket): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }

    if (this.socket === closedSocket) {
      try {
        closedSocket.removeAllListeners?.();
        if (closedSocket.readyState === 0 || closedSocket.readyState === 1) {
          closedSocket.close();
        }
      } catch {
        // Ignore cleanup close error
      }
      this.socket = null;
    }

    if (this.stopped || this.reconnectTimer) return;

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectWebSocket();
    }, this.reconnectDelayMs);
  }

  private logDisconnectThrottled(message: string): void {
    const now = Date.now();
    if (now - this.lastErrorLogAtMs >= 60_000) {
      this.lastErrorLogAtMs = now;
      console.warn(message);
    }
  }

  private handleRawMessage(rawData: WebSocket.RawData): void {
    let parsed: unknown;
    try {
      const text = typeof rawData === 'string' ? rawData : rawData.toString();
      parsed = JSON.parse(text);
    } catch {
      return;
    }

    const messages = Array.isArray(parsed) ? parsed : [parsed];
    let updatedAny = false;

    for (const entry of messages) {
      if (!entry || typeof entry !== 'object') continue;
      const msg = entry as SiftingTickMessage & Record<string, unknown>;

      if (msg.f === 'pong') {
        continue;
      }
      if (msg.f === 'ack') {
        this.lastErrorLogAtMs = 0;
        console.info('Sifting.io ack:', JSON.stringify(msg));
        continue;
      }
      if (msg.f === 'error') {
        const errText = JSON.stringify(msg);
        this.lastDisconnectReason = `Sifting API error: ${errText}`;
        console.error('Sifting.io error frame:', errText);
        continue;
      }
      if (msg.f !== 'tick' || typeof msg.s !== 'string') continue;

      const symbol = msg.s.toUpperCase();
      const bid = validPositive(msg.b) ?? validPositive(msg.p);
      const ask = validPositive(msg.a) ?? validPositive(msg.p) ?? bid;
      const ref = validPositive(msg.p) ?? ask ?? bid;
      if (!bid || !ask || !ref) continue;

      const tickMs =
        typeof msg.t === 'number' && Number.isFinite(msg.t) && msg.t > 0 ? msg.t : Date.now();
      const timestampSec = Math.floor(tickMs / 1000);

      if (symbol === 'XAUUSD' || symbol === 'XAGUSD') {
        const metal: MetalCode = symbol === 'XAUUSD' ? 'XAU' : 'XAG';
        const quote: SpotQuote = {
          metal,
          bid,
          ask,
          price: ask,
          timestamp: timestampSec,
          source: 'sifting.io',
        };
        if (metal === 'XAU') {
          this.goldQuote = quote;
        } else {
          this.silverQuote = quote;
        }
        this.lastTickAtMs = tickMs;
        updatedAny = true;
      } else if (symbol === 'USDINR') {
        if (!this.usdInrOverride) {
          this.usdInrRate = ref;
          this.fxSource = 'sifting.io';
        }
        this.lastFxTickAtMs = tickMs;
        this.lastTickAtMs = Math.max(this.lastTickAtMs, tickMs);
        updatedAny = true;
      }
    }

    if (!updatedAny) return;

    this.scheduleDiskPersist();

    if (this.goldQuote && this.silverQuote && this.usdInrRate) {
      this.onTickCallback?.();
    }
  }

  private async ensureUsdInrFallback(): Promise<void> {
    if (this.usdInrOverride && this.usdInrOverride > 0) {
      this.usdInrRate = this.usdInrOverride;
      this.fxSource = 'env-override';
      return;
    }

    // If Sifting's FX channel ticked USDINR within the last 60s, keep the live WS tick
    const startedAtMs = Date.now();
    if (this.lastFxTickAtMs > 0 && startedAtMs - this.lastFxTickAtMs < this.fxFallbackIntervalMs) {
      return;
    }

    try {
      const fx = await this.fxFetcher(this.usdInrOverride, this.fxFallbackIntervalMs);
      // Do not overwrite if a live WebSocket USDINR tick arrived while REST fallback was in flight
      if (this.lastFxTickAtMs >= startedAtMs) {
        return;
      }
      this.usdInrRate = fx.rate;
      this.fxSource = fx.source;
      this.scheduleDiskPersist();
    } catch {
      // Non-fatal if persisted or prior USD/INR rate already exists
    }
  }

  private scheduleDiskPersist(): void {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.flushSpotCacheNow();
    }, PERSIST_DEBOUNCE_MS);
  }

  private flushSpotCacheNow(): void {
    if (!this.goldQuote || !this.silverQuote || !this.usdInrRate) return;
    saveSpotCache(
      {
        gold: this.goldQuote,
        silver: this.silverQuote,
        usdInr: this.usdInrRate,
        fxSource: this.fxSource,
        savedAt: new Date().toISOString(),
      },
      this.cacheFilePath
    );
  }
}
