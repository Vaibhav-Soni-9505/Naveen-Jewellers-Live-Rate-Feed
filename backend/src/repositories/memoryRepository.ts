import { randomUUID } from 'node:crypto';
import type { RateItemId } from '../priceEngine/types.js';
import type {
  AdminSessionRecord,
  AdminUserRecord,
  AppRepository,
  AuditLogRecord,
  DailyStatsRecord,
  LastMarketSpotRecord,
  PersistedSettings,
} from './types.js';

export class MemoryRepository implements AppRepository {
  readonly kind = 'memory' as const;
  private settings: PersistedSettings;
  private audits: AuditLogRecord[] = [];
  private stats = new Map<string, DailyStatsRecord>();
  private lastMarketSpot: LastMarketSpotRecord | null = null;
  private adminsByEmail = new Map<string, AdminUserRecord>();
  private adminsById = new Map<string, AdminUserRecord>();
  private sessions = new Map<string, AdminSessionRecord>();

  constructor(initialSettings?: Partial<PersistedSettings>) {
    this.settings = {
      importDutyPct: 15,
      gstPct: 3,
      goldLocalBasisPct: 0.55,
      goldPurityFactor: 0.995,
      goldShopMarginInr: 0,
      gold22kRatio: 0.925,
      gold22kMarginInr: 0,
      silverLocalBasisPct: 1.65,
      silverPurityFactor: 0.999,
      silverShopMarginInr: 0,
      isRateFrozen: false,
      frozenGold24kInr: null,
      frozenGold22kInr: null,
      frozenSilver999Inr: null,
      noticeBanner: 'Naveen Jewellers, Ratanada · Open 10:30 AM – 8:30 PM',
      updatedAt: new Date(),
      ...initialSettings,
    };
  }

  async getSettings(): Promise<PersistedSettings> {
    return { ...this.settings };
  }

  async updateSettings(
    patch: Partial<Omit<PersistedSettings, 'updatedAt'>>,
    meta: { adminUserId?: string; adminEmail: string; reason: string }
  ): Promise<PersistedSettings> {
    this.settings = {
      ...this.settings,
      ...patch,
      updatedAt: new Date(),
    };
    this.audits.unshift({
      id: randomUUID(),
      adminEmail: meta.adminEmail,
      reason: meta.reason,
      settingsSnapshot: { ...this.settings },
      createdAt: new Date(),
    });
    return { ...this.settings };
  }

  async getRecentAudits(limit = 20): Promise<AuditLogRecord[]> {
    return this.audits.slice(0, limit);
  }

  async upsertDailyStat(
    dateIst: string,
    itemId: RateItemId,
    currentPrice: number
  ): Promise<DailyStatsRecord> {
    const key = `${dateIst}:${itemId}`;
    const existing = this.stats.get(key);
    if (existing) {
      existing.highPrice = Math.max(existing.highPrice, currentPrice);
      existing.lowPrice = Math.min(existing.lowPrice, currentPrice);
      existing.lastPrice = currentPrice;
      return { ...existing };
    }

    // Find most recent prior date for prevClose
    let prevClose: number = currentPrice;
    let latestDate = '';
    for (const row of this.stats.values()) {
      if (row.itemId === itemId && row.dateIst < dateIst && row.dateIst > latestDate) {
        latestDate = row.dateIst;
        prevClose = row.lastPrice;
      }
    }

    const created: DailyStatsRecord = {
      dateIst,
      itemId,
      openPrice: currentPrice,
      highPrice: currentPrice,
      lowPrice: currentPrice,
      prevClosePrice: prevClose,
      lastPrice: currentPrice,
    };
    this.stats.set(key, created);
    return { ...created };
  }

  async getDailyStats(
    dateIst: string
  ): Promise<Record<RateItemId, DailyStatsRecord | undefined>> {
    return {
      GOLD_24K_995: this.stats.get(`${dateIst}:GOLD_24K_995`),
      GOLD_22K: this.stats.get(`${dateIst}:GOLD_22K`),
      SILVER_999_PETI: this.stats.get(`${dateIst}:SILVER_999_PETI`),
    };
  }

  async resetDailyStats(dateIst: string): Promise<void> {
    for (const itemId of ['GOLD_24K_995', 'GOLD_22K', 'SILVER_999_PETI'] as const) {
      this.stats.delete(`${dateIst}:${itemId}`);
    }
  }

  async getLastMarketSpot(): Promise<LastMarketSpotRecord | null> {
    return this.lastMarketSpot ? { ...this.lastMarketSpot } : null;
  }

  async saveLastMarketSpot(spot: LastMarketSpotRecord): Promise<void> {
    this.lastMarketSpot = { ...spot };
  }

  async findAdminByEmail(email: string): Promise<AdminUserRecord | null> {
    return this.adminsByEmail.get(email.toLowerCase().trim()) ?? null;
  }

  async findAdminById(id: string): Promise<AdminUserRecord | null> {
    return this.adminsById.get(id) ?? null;
  }

  async upsertAdminUser(input: {
    email: string;
    name: string;
    passwordHash: string;
  }): Promise<AdminUserRecord> {
    const email = input.email.toLowerCase().trim();
    const existing = this.adminsByEmail.get(email);
    const record: AdminUserRecord = {
      id: existing?.id ?? randomUUID(),
      email,
      name: input.name,
      passwordHash: input.passwordHash,
      isActive: true,
    };
    this.adminsByEmail.set(email, record);
    this.adminsById.set(record.id, record);
    return record;
  }

  async createSession(input: {
    userId: string;
    expiresAt: Date;
  }): Promise<AdminSessionRecord> {
    const session: AdminSessionRecord = {
      id: randomUUID(),
      userId: input.userId,
      expiresAt: input.expiresAt,
      revokedAt: null,
    };
    this.sessions.set(session.id, session);
    return session;
  }

  async findActiveSession(sessionId: string): Promise<AdminSessionRecord | null> {
    const session = this.sessions.get(sessionId);
    if (!session || session.revokedAt !== null || session.expiresAt <= new Date()) {
      return null;
    }
    return session;
  }

  async revokeSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.revokedAt = new Date();
    }
  }
}
