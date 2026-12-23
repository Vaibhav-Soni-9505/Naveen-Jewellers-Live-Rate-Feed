import type { PriceEngineConfig, RateItemId } from '../priceEngine/types.js';

export interface PersistedSettings {
  importDutyPct: number;
  gstPct: number;
  goldLocalBasisPct: number;
  goldPurityFactor: number;
  goldShopMarginInr: number;
  gold22kRatio: number;
  gold22kMarginInr: number;
  silverLocalBasisPct: number;
  silverPurityFactor: number;
  silverShopMarginInr: number;
  isRateFrozen: boolean;
  frozenGold24kInr: number | null;
  frozenGold22kInr: number | null;
  frozenSilver999Inr: number | null;
  noticeBanner: string;
  updatedAt: Date;
}

export interface AuditLogRecord {
  id: string;
  adminEmail: string;
  reason: string;
  settingsSnapshot: unknown;
  createdAt: Date;
}

export interface DailyStatsRecord {
  dateIst: string;
  itemId: RateItemId;
  openPrice: number;
  highPrice: number;
  lowPrice: number;
  prevClosePrice: number | null;
  lastPrice: number;
}

export interface LastMarketSpotRecord {
  goldUsd: number;
  silverUsd: number;
  usdInr: number;
  goldBid: number | null;
  goldAsk: number | null;
  silverBid: number | null;
  silverAsk: number | null;
  provider: string;
  fxSource: string;
  fetchedAt: Date;
}

export interface AdminUserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  isActive: boolean;
}

export interface AdminSessionRecord {
  id: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
}

export interface AppRepository {
  readonly kind: 'postgresql' | 'memory';
  getSettings(): Promise<PersistedSettings>;
  updateSettings(
    patch: Partial<Omit<PersistedSettings, 'updatedAt'>>,
    meta: { adminUserId?: string; adminEmail: string; reason: string }
  ): Promise<PersistedSettings>;
  getRecentAudits(limit?: number): Promise<AuditLogRecord[]>;

  upsertDailyStat(
    dateIst: string,
    itemId: RateItemId,
    currentPrice: number
  ): Promise<DailyStatsRecord>;
  getDailyStats(dateIst: string): Promise<Record<RateItemId, DailyStatsRecord | undefined>>;
  resetDailyStats(dateIst: string): Promise<void>;

  getLastMarketSpot(): Promise<LastMarketSpotRecord | null>;
  saveLastMarketSpot(spot: LastMarketSpotRecord): Promise<void>;

  findAdminByEmail(email: string): Promise<AdminUserRecord | null>;
  findAdminById(id: string): Promise<AdminUserRecord | null>;
  upsertAdminUser(input: {
    email: string;
    name: string;
    passwordHash: string;
  }): Promise<AdminUserRecord>;

  createSession(input: {
    userId: string;
    expiresAt: Date;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<AdminSessionRecord>;
  findActiveSession(sessionId: string): Promise<AdminSessionRecord | null>;
  revokeSession(sessionId: string): Promise<void>;
}

export function settingsToEngineConfig(s: PersistedSettings): PriceEngineConfig {
  return {
    gold24k995: {
      importDutyPct: s.importDutyPct,
      localBasisPct: s.goldLocalBasisPct,
      purityFactor: s.goldPurityFactor,
      shopMarginInr: s.goldShopMarginInr,
      gstPct: s.gstPct,
      buySpreadInr: null,
    },
    gold22k: {
      ratioOf24k: s.gold22kRatio,
      marginInr: s.gold22kMarginInr,
      buySpreadInr: null,
    },
    silver999Peti: {
      importDutyPct: s.importDutyPct,
      localBasisPct: s.silverLocalBasisPct,
      purityFactor: s.silverPurityFactor,
      shopMarginInr: s.silverShopMarginInr,
      gstPct: s.gstPct,
      buySpreadInr: null,
    },
  };
}
