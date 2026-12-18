import type { Response } from 'express';
import { NAVEEN_JEWELLERS_INFO, getIstStatus } from '../config/shopInfo.js';
import { calculateRates } from '../priceEngine/priceEngine.js';
import { formatNetworkError } from '../priceEngine/providers/networkError.js';
import type { MarketDataProvider } from '../priceEngine/providers/types.js';
import type { MarketSnapshot, RateItemId } from '../priceEngine/types.js';
import { settingsToEngineConfig, type AppRepository } from '../repositories/types.js';

export type TickDirection = 'up' | 'down' | 'same';

export interface RateHistoryPointDto {
  price: number;
  timestamp: string;
}

export interface FeedHealthDto {
  status: 'live' | 'stale';
  isStale: boolean;
  isWeekendOffHours: boolean;
  isMarketClosed: boolean;
  marketStatus: 'open' | 'daily_break' | 'weekend_closed';
  pollIntervalMs: number;
  lastLiveAt: string;
  ageSeconds: number;
  reason?: string;
}

export interface LiveRateItemDto {
  id: RateItemId;
  name: string;
  subtitle: string;
  unitLabel: '10g' | '1kg';
  sell: number;
  high: number;
  low: number;
  tChange: number;
  direction: TickDirection;
  isChanging: boolean;
  history: RateHistoryPointDto[];
}

export interface LiveRatesPayload {
  items: LiveRateItemDto[];
  spot: {
    goldUsd: number;
    silverUsd: number;
    usdInr: number;
  };
  isRateFrozen: boolean;
  noticeBanner: string;
  shopStatus: {
    dateIst: string;
    timeIstFormatted: string;
    isOpen: boolean;
    hoursDisplay: string;
  };
  feedHealth: FeedHealthDto;
  provider: string;
  updatedAt: string;
}

const DEFAULT_POLL_INTERVAL_MS = 15_000;
const OFF_HOURS_POLL_INTERVAL_MS = 60_000;
const STALE_AGE_THRESHOLD_MS = 120_000;
const OUTAGE_LOG_THROTTLE_MS = 120_000;

/**
 * Global spot bullion (COMEX/LBMA OTC) is closed Friday 22:00 UTC -> Sunday 22:00 UTC
 * (~Saturday 3:30 AM IST -> Monday 3:30 AM IST). Slowing polling during this window saves API quota.
 */
export function isGlobalBullionWeekendClosed(date: Date = new Date()): boolean {
  const day = date.getUTCDay();
  const hour = date.getUTCHours();
  if (day === 6) return true; // Saturday UTC
  if (day === 5 && hour >= 22) return true; // Friday after 22:00 UTC
  if (day === 0 && hour < 22) return true; // Sunday before 22:00 UTC
  return false;
}

/**
 * Daily 1-hour global COMEX/OTC spot maintenance break (Mon–Thu 21:00–23:00 UTC,
 * i.e. 02:30 AM – 04:30 AM IST covering both EST and EDT shifts).
 */
export function isGlobalDailyMaintenanceBreak(date: Date = new Date()): boolean {
  const day = date.getUTCDay();
  const hour = date.getUTCHours();
  return day >= 1 && day <= 4 && (hour === 21 || hour === 22);
}

export class RateService {
  private readonly provider: MarketDataProvider;
  private readonly repo: AppRepository;
  private readonly pollIntervalMs: number;
  private readonly offHoursPollIntervalMs: number;
  private readonly now: () => Date;
  private readonly sseClients = new Set<Response>();

  private pollTimer: NodeJS.Timeout | null = null;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private stopped = true;
  private lastMarketSnapshot: MarketSnapshot | null = null;
  private lastLiveFetchAtIso: string | null = null;
  private lastPayload: LiveRatesPayload | null = null;
  private previousSellByItem = new Map<RateItemId, number>();
  private lastDirectionByItem = new Map<RateItemId, TickDirection>();
  private unchangedStreakByItem = new Map<RateItemId, number>();
  private lastPollHadMovement = true;
  private sessionHistoryDateIst: string | null = null;
  private sessionHistoryByItem = new Map<RateItemId, RateHistoryPointDto[]>();
  private refreshInFlight: Promise<LiveRatesPayload> | null = null;
  private consecutiveFetchFailures = 0;
  private lastOutageLogAtMs = 0;

  constructor(options: {
    provider: MarketDataProvider;
    repo: AppRepository;
    pollIntervalMs?: number;
    offHoursPollIntervalMs?: number;
    now?: () => Date;
  }) {
    this.provider = options.provider;
    this.repo = options.repo;
    this.pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
    this.offHoursPollIntervalMs =
      options.offHoursPollIntervalMs ?? Math.max(this.pollIntervalMs, OFF_HOURS_POLL_INTERVAL_MS);
    this.now = options.now ?? (() => new Date());
  }

  getEffectivePollIntervalMs(): number {
    const current = this.now();
    const inDailyQuietBreak = isGlobalDailyMaintenanceBreak(current) && !this.lastPollHadMovement;
    const baseInterval =
      isGlobalBullionWeekendClosed(current) || inDailyQuietBreak
        ? this.offHoursPollIntervalMs
        : this.pollIntervalMs;

    if (this.consecutiveFetchFailures > 0) {
      const backedOff = baseInterval * 2 ** Math.min(3, this.consecutiveFetchFailures - 1);
      return Math.min(this.offHoursPollIntervalMs, backedOff);
    }

    return baseInterval;
  }

  getFeedHealth(): FeedHealthDto {
    const current = this.now();
    const nowMs = current.getTime();
    const lastLiveIso = this.lastLiveFetchAtIso ?? new Date(nowMs).toISOString();
    const ageMs = this.lastLiveFetchAtIso ? Math.max(0, nowMs - Date.parse(this.lastLiveFetchAtIso)) : 0;
    const isProviderStale = Boolean(this.lastMarketSnapshot?.isStale);
    const isAgedOut = this.lastLiveFetchAtIso ? ageMs > STALE_AGE_THRESHOLD_MS : false;
    const isStale = isProviderStale || isAgedOut;
    const isWeekendClosed = isGlobalBullionWeekendClosed(current);
    const isDailyBreak = isGlobalDailyMaintenanceBreak(current) && !this.lastPollHadMovement;
    const marketStatus: FeedHealthDto['marketStatus'] = isWeekendClosed
      ? 'weekend_closed'
      : isDailyBreak
        ? 'daily_break'
        : 'open';

    return {
      status: isStale ? 'stale' : 'live',
      isStale,
      isWeekendOffHours: isWeekendClosed,
      isMarketClosed: marketStatus !== 'open',
      marketStatus,
      pollIntervalMs: this.getEffectivePollIntervalMs(),
      lastLiveAt: lastLiveIso,
      ageSeconds: Math.round(ageMs / 1000),
      ...(this.lastMarketSnapshot?.staleReason
        ? { reason: this.lastMarketSnapshot.staleReason }
        : {}),
    };
  }

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;

    const runInitial = async () => {
      try {
        await this.refresh();
      } catch (err) {
        this.handleRefreshFailure('Initial', err);
      } finally {
        this.scheduleNextPoll();
      }
    };

    void runInitial();

    this.heartbeatTimer = setInterval(() => {
      for (const res of this.sseClients) {
        try {
          res.write(': heartbeat\n\n');
        } catch {
          this.sseClients.delete(res);
        }
      }
    }, 20_000);
  }

  private handleRefreshFailure(phase: 'Initial' | 'Scheduled', err: unknown): void {
    this.consecutiveFetchFailures += 1;
    const message = formatNetworkError(err);
    const nowMs = this.now().getTime();

    if (
      this.consecutiveFetchFailures === 1 ||
      nowMs - this.lastOutageLogAtMs >= OUTAGE_LOG_THROTTLE_MS
    ) {
      this.lastOutageLogAtMs = nowMs;
      console.error(
        `${phase} rate refresh failed (attempt #${this.consecutiveFetchFailures}): ${message}`
      );
    }

    if (this.lastPayload) {
      const degraded = this.withFreshClock(this.lastPayload, {
        forceStaleReason: message,
      });
      this.lastPayload = degraded;
      this.broadcast(degraded);
    }
  }

  private scheduleNextPoll(): void {
    if (this.stopped) return;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
    }

    const delayMs = this.getEffectivePollIntervalMs();
    this.pollTimer = setTimeout(() => {
      void this.refresh()
        .catch((err) => {
          this.handleRefreshFailure('Scheduled', err);
        })
        .finally(() => {
          this.scheduleNextPoll();
        });
    }, delayMs);
  }

  stop(): void {
    this.stopped = true;
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const res of this.sseClients) {
      try {
        res.end();
      } catch {
        // Ignore already-closed connections
      }
    }
    this.sseClients.clear();
  }

  getClientCount(): number {
    return this.sseClients.size;
  }

  getLastMarketSnapshot(): MarketSnapshot | null {
    return this.lastMarketSnapshot;
  }

  async getLatestPayload(): Promise<LiveRatesPayload> {
    if (this.lastPayload) {
      return this.withFreshClock(this.lastPayload);
    }
    return this.refresh();
  }

  /**
   * Resets today's intraday High/Low stats & session chart points so freshly calibrated rules
   * start from clean current market numbers.
   */
  async resetTodayStats(): Promise<LiveRatesPayload> {
    const ist = getIstStatus();
    await this.repo.resetDailyStats(ist.dateIst);
    this.sessionHistoryByItem.clear();
    this.previousSellByItem.clear();
    this.unchangedStreakByItem.clear();
    return this.refresh({ reuseCachedSpot: Boolean(this.lastMarketSnapshot) });
  }

  /**
   * Recomputes prices using the latest cached spot (or fresh market fetch) and broadcasts via SSE.
   */
  async refresh(options: { reuseCachedSpot?: boolean } = {}): Promise<LiveRatesPayload> {
    if (this.refreshInFlight && !options.reuseCachedSpot) {
      return this.refreshInFlight;
    }

    const work = (async () => {
      const settings = await this.repo.getSettings();
      const snapshot =
        options.reuseCachedSpot && this.lastMarketSnapshot
          ? this.lastMarketSnapshot
          : await this.provider.fetchSnapshot();

      this.lastMarketSnapshot = snapshot;
      const recordedAt = new Date().toISOString();
      if (!snapshot.isStale) {
        if (this.consecutiveFetchFailures > 0) {
          console.info(
            `Rate refresh recovered after ${this.consecutiveFetchFailures} failed attempt(s).`
          );
          this.consecutiveFetchFailures = 0;
          this.lastOutageLogAtMs = 0;
        }
        this.lastLiveFetchAtIso =
          this.provider.name === 'snapshot-mock'
            ? recordedAt
            : snapshot.fetchedAt || recordedAt;
      }

      const engineConfig = settingsToEngineConfig(settings);
      const computed = calculateRates(snapshot, engineConfig);
      const ist = getIstStatus();

      if (this.sessionHistoryDateIst && this.sessionHistoryDateIst !== ist.dateIst) {
        this.sessionHistoryByItem.clear();
      }
      this.sessionHistoryDateIst = ist.dateIst;

      const frozenOverrides: Record<RateItemId, number | null> = {
        GOLD_24K_995: settings.frozenGold24kInr,
        GOLD_22K: settings.frozenGold22kInr,
        SILVER_999_PETI: settings.frozenSilver999Inr,
      };

      const shouldRecordTick = !snapshot.isStale || Boolean(options.reuseCachedSpot);
      const current = this.now();
      const isWeekendClosed = isGlobalBullionWeekendClosed(current);
      const isDailyBreak = isGlobalDailyMaintenanceBreak(current);
      let anyMovementThisPoll = false;

      const items: LiveRateItemDto[] = [];
      for (const item of computed.items) {
        const override = settings.isRateFrozen ? frozenOverrides[item.id] : null;
        const sell =
          typeof override === 'number' && override > 0 ? Math.round(override) : item.sell;

        const stat = await this.repo.upsertDailyStat(ist.dateIst, item.id, sell);
        const prevSell = this.previousSellByItem.get(item.id);
        const baseline = stat.prevClosePrice ?? stat.openPrice;
        const intradayDelta = sell - baseline;

        const priceChanged = typeof prevSell === 'number' && sell !== prevSell;
        if (priceChanged) {
          anyMovementThisPoll = true;
        }
        const nextStreak = priceChanged ? 0 : (this.unchangedStreakByItem.get(item.id) ?? 0) + 1;
        this.unchangedStreakByItem.set(item.id, nextStreak);

        let direction: TickDirection =
          this.lastDirectionByItem.get(item.id) ??
          (intradayDelta > 0 ? 'up' : intradayDelta < 0 ? 'down' : 'same');

        if (priceChanged) {
          direction = sell > prevSell! ? 'up' : 'down';
        }
        this.previousSellByItem.set(item.id, sell);
        if (direction !== 'same') {
          this.lastDirectionByItem.set(item.id, direction);
        }

        // Stop blinking whenever rate is frozen, feed is stale, global market is in weekend/daily break with no movement, or price stays unchanged for 3+ polls (~45s)
        const marketClosedInactive = (isWeekendClosed || isDailyBreak) && !priceChanged;
        const stagnantNoChange = nextStreak >= 3;
        const isChanging =
          !settings.isRateFrozen &&
          !snapshot.isStale &&
          !marketClosedInactive &&
          !stagnantNoChange &&
          direction !== 'same';

        const displayDirection: TickDirection = isChanging ? direction : 'same';

        const series = this.sessionHistoryByItem.get(item.id) ?? [];
        const lastRecorded = series[series.length - 1];
        const hasNewPricePoint = !lastRecorded || lastRecorded.price !== sell;
        // Keep graph curve honest & free of flat duplicate steps:
        // append only on startup (empty) or when a non-stale price change occurs.
        const updatedSeries =
          series.length === 0 || (shouldRecordTick && hasNewPricePoint)
            ? [...series.slice(-59), { price: sell, timestamp: recordedAt }]
            : series;
        this.sessionHistoryByItem.set(item.id, updatedSeries);

        items.push({
          id: item.id,
          name: item.name,
          subtitle: item.subtitle,
          unitLabel: item.unitLabel,
          sell,
          high: stat.highPrice,
          low: stat.lowPrice,
          tChange: intradayDelta,
          direction: displayDirection,
          isChanging,
          history: updatedSeries,
        });
      }

      this.lastPollHadMovement = anyMovementThisPoll;

      const payload: LiveRatesPayload = {
        items,
        spot: {
          goldUsd: snapshot.gold.ask,
          silverUsd: snapshot.silver.ask,
          usdInr: snapshot.usdInr,
        },
        isRateFrozen: settings.isRateFrozen,
        noticeBanner: settings.noticeBanner,
        shopStatus: {
          dateIst: ist.dateIst,
          timeIstFormatted: ist.timeIstFormatted,
          isOpen: ist.isOpen,
          hoursDisplay: NAVEEN_JEWELLERS_INFO.hours.displayHours,
        },
        feedHealth: this.getFeedHealth(),
        provider: this.provider.name,
        updatedAt: this.lastLiveFetchAtIso ?? recordedAt,
      };

      this.lastPayload = payload;
      this.broadcast(payload);
      return payload;
    })();

    if (!options.reuseCachedSpot) {
      this.refreshInFlight = work;
    }

    try {
      return await work;
    } finally {
      if (!options.reuseCachedSpot) {
        this.refreshInFlight = null;
      }
    }
  }

  addSseClient(res: Response): void {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    this.sseClients.add(res);

    res.on('close', () => {
      this.sseClients.delete(res);
    });

    void this.getLatestPayload()
      .then((payload) => {
        if (!res.writableEnded) {
          res.write(`event: rates\ndata: ${JSON.stringify(payload)}\n\n`);
        }
      })
      .catch((err) => {
        if (!res.writableEnded) {
          res.write(
            `event: error\ndata: ${JSON.stringify({
              message: formatNetworkError(err),
            })}\n\n`
          );
        }
      });
  }

  private broadcast(payload: LiveRatesPayload): void {
    const serialized = `event: rates\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of this.sseClients) {
      if (res.writableEnded) {
        this.sseClients.delete(res);
        continue;
      }
      try {
        res.write(serialized);
      } catch {
        this.sseClients.delete(res);
      }
    }
  }

  private withFreshClock(
    payload: LiveRatesPayload,
    opts?: { forceStaleReason?: string }
  ): LiveRatesPayload {
    const ist = getIstStatus();
    const health = this.getFeedHealth();
    const feedHealth: FeedHealthDto = opts?.forceStaleReason
      ? {
          ...health,
          status: 'stale',
          isStale: true,
          reason: opts.forceStaleReason,
        }
      : health;

    return {
      ...payload,
      feedHealth,
      shopStatus: {
        ...payload.shopStatus,
        dateIst: ist.dateIst,
        timeIstFormatted: ist.timeIstFormatted,
        isOpen: ist.isOpen,
      },
    };
  }
}
