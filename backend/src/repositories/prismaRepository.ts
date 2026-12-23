import { PrismaClient } from '@prisma/client';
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

export class PrismaRepository implements AppRepository {
  readonly kind = 'postgresql' as const;
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient = new PrismaClient()) {
    this.prisma = prisma;
  }

  async getSettings(): Promise<PersistedSettings> {
    const existing = await this.prisma.priceEngineSettings.findUnique({
      where: { id: 1 },
    });
    if (existing) return existing;

    return this.prisma.priceEngineSettings.create({
      data: { id: 1 },
    });
  }

  async updateSettings(
    patch: Partial<Omit<PersistedSettings, 'updatedAt'>>,
    meta: { adminUserId?: string; adminEmail: string; reason: string }
  ): Promise<PersistedSettings> {
    await this.getSettings();
    const updated = await this.prisma.priceEngineSettings.update({
      where: { id: 1 },
      data: patch,
    });

    await this.prisma.priceSettingsAudit.create({
      data: {
        adminUserId: meta.adminUserId,
        adminEmail: meta.adminEmail,
        reason: meta.reason,
        settingsSnapshot: JSON.parse(JSON.stringify(updated)),
      },
    });

    return updated;
  }

  async getRecentAudits(limit = 20): Promise<AuditLogRecord[]> {
    return this.prisma.priceSettingsAudit.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        adminEmail: true,
        reason: true,
        settingsSnapshot: true,
        createdAt: true,
      },
    });
  }

  async upsertDailyStat(
    dateIst: string,
    itemId: RateItemId,
    currentPrice: number
  ): Promise<DailyStatsRecord> {
    const existing = await this.prisma.dailyMarketStats.findUnique({
      where: { dateIst_itemId: { dateIst, itemId } },
    });

    if (existing) {
      const updated = await this.prisma.dailyMarketStats.update({
        where: { id: existing.id },
        data: {
          highPrice: Math.max(existing.highPrice, currentPrice),
          lowPrice: Math.min(existing.lowPrice, currentPrice),
          lastPrice: currentPrice,
        },
      });
      return {
        dateIst: updated.dateIst,
        itemId: updated.itemId as RateItemId,
        openPrice: updated.openPrice,
        highPrice: updated.highPrice,
        lowPrice: updated.lowPrice,
        prevClosePrice: updated.prevClosePrice,
        lastPrice: updated.lastPrice,
      };
    }

    const previousDay = await this.prisma.dailyMarketStats.findFirst({
      where: { itemId, dateIst: { lt: dateIst } },
      orderBy: { dateIst: 'desc' },
    });

    const created = await this.prisma.dailyMarketStats.create({
      data: {
        dateIst,
        itemId,
        openPrice: currentPrice,
        highPrice: currentPrice,
        lowPrice: currentPrice,
        prevClosePrice: previousDay?.lastPrice ?? currentPrice,
        lastPrice: currentPrice,
      },
    });

    return {
      dateIst: created.dateIst,
      itemId: created.itemId as RateItemId,
      openPrice: created.openPrice,
      highPrice: created.highPrice,
      lowPrice: created.lowPrice,
      prevClosePrice: created.prevClosePrice,
      lastPrice: created.lastPrice,
    };
  }

  async getDailyStats(
    dateIst: string
  ): Promise<Record<RateItemId, DailyStatsRecord | undefined>> {
    const rows = await this.prisma.dailyMarketStats.findMany({
      where: { dateIst },
    });
    const map: Record<RateItemId, DailyStatsRecord | undefined> = {
      GOLD_24K_995: undefined,
      GOLD_22K: undefined,
      SILVER_999_PETI: undefined,
    };
    for (const row of rows) {
      map[row.itemId as RateItemId] = {
        dateIst: row.dateIst,
        itemId: row.itemId as RateItemId,
        openPrice: row.openPrice,
        highPrice: row.highPrice,
        lowPrice: row.lowPrice,
        prevClosePrice: row.prevClosePrice,
        lastPrice: row.lastPrice,
      };
    }
    return map;
  }

  async resetDailyStats(dateIst: string): Promise<void> {
    await this.prisma.dailyMarketStats.deleteMany({
      where: { dateIst },
    });
  }

  async getLastMarketSpot(): Promise<LastMarketSpotRecord | null> {
    const row = await this.prisma.lastMarketSpot.findUnique({
      where: { id: 1 },
    });
    if (!row) return null;
    return {
      goldUsd: row.goldUsd,
      silverUsd: row.silverUsd,
      usdInr: row.usdInr,
      goldBid: row.goldBid,
      goldAsk: row.goldAsk,
      silverBid: row.silverBid,
      silverAsk: row.silverAsk,
      provider: row.provider,
      fxSource: row.fxSource,
      fetchedAt: row.fetchedAt,
    };
  }

  async saveLastMarketSpot(spot: LastMarketSpotRecord): Promise<void> {
    await this.prisma.lastMarketSpot.upsert({
      where: { id: 1 },
      update: {
        goldUsd: spot.goldUsd,
        silverUsd: spot.silverUsd,
        usdInr: spot.usdInr,
        goldBid: spot.goldBid,
        goldAsk: spot.goldAsk,
        silverBid: spot.silverBid,
        silverAsk: spot.silverAsk,
        provider: spot.provider,
        fxSource: spot.fxSource,
        fetchedAt: spot.fetchedAt,
      },
      create: {
        id: 1,
        goldUsd: spot.goldUsd,
        silverUsd: spot.silverUsd,
        usdInr: spot.usdInr,
        goldBid: spot.goldBid,
        goldAsk: spot.goldAsk,
        silverBid: spot.silverBid,
        silverAsk: spot.silverAsk,
        provider: spot.provider,
        fxSource: spot.fxSource,
        fetchedAt: spot.fetchedAt,
      },
    });
  }

  async findAdminByEmail(email: string): Promise<AdminUserRecord | null> {
    return this.prisma.adminUser.findUnique({
      where: { email: email.toLowerCase().trim() },
      select: {
        id: true,
        email: true,
        name: true,
        passwordHash: true,
        isActive: true,
      },
    });
  }

  async findAdminById(id: string): Promise<AdminUserRecord | null> {
    return this.prisma.adminUser.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        passwordHash: true,
        isActive: true,
      },
    });
  }

  async upsertAdminUser(input: {
    email: string;
    name: string;
    passwordHash: string;
  }): Promise<AdminUserRecord> {
    const normalizedEmail = input.email.toLowerCase().trim();
    return this.prisma.adminUser.upsert({
      where: { email: normalizedEmail },
      update: {
        name: input.name,
        passwordHash: input.passwordHash,
        isActive: true,
      },
      create: {
        email: normalizedEmail,
        name: input.name,
        passwordHash: input.passwordHash,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        name: true,
        passwordHash: true,
        isActive: true,
      },
    });
  }

  async createSession(input: {
    userId: string;
    expiresAt: Date;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<AdminSessionRecord> {
    return this.prisma.adminSession.create({
      data: {
        userId: input.userId,
        expiresAt: input.expiresAt,
        userAgent: input.userAgent,
        ipAddress: input.ipAddress,
      },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        revokedAt: true,
      },
    });
  }

  async findActiveSession(sessionId: string): Promise<AdminSessionRecord | null> {
    const session = await this.prisma.adminSession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        revokedAt: true,
      },
    });
    if (!session || session.revokedAt !== null || session.expiresAt <= new Date()) {
      return null;
    }
    return session;
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.prisma.adminSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
