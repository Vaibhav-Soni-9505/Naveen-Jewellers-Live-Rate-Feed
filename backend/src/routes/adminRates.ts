import { Router } from 'express';
import { z } from 'zod';
import {
  createAdminMiddleware,
  type AuthenticatedAdminRequest,
} from '../middleware/requireAdmin.js';
import { calculateRates, calibrateAgainstBenchmark } from '../priceEngine/priceEngine.js';
import {
  settingsToEngineConfig,
  type AppRepository,
  type PersistedSettings,
} from '../repositories/types.js';
import type { RateService } from '../services/rateService.js';

const updateSettingsSchema = z.object({
  importDutyPct: z.number().min(0).max(50).optional(),
  gstPct: z.number().min(0).max(28).optional(),
  goldLocalBasisPct: z.number().min(-20).max(30).optional(),
  goldPurityFactor: z.number().min(0.5).max(1.05).optional(),
  goldShopMarginInr: z.number().min(-25000).max(50000).optional(),
  gold22kRatio: z.number().min(0.5).max(1.05).optional(),
  gold22kMarginInr: z.number().min(-25000).max(50000).optional(),
  silverLocalBasisPct: z.number().min(-20).max(30).optional(),
  silverPurityFactor: z.number().min(0.5).max(1.05).optional(),
  silverShopMarginInr: z.number().min(-25000).max(50000).optional(),
  isRateFrozen: z.boolean().optional(),
  frozenGold24kInr: z.number().int().positive().nullable().optional(),
  frozenGold22kInr: z.number().int().positive().nullable().optional(),
  frozenSilver999Inr: z.number().int().positive().nullable().optional(),
  noticeBanner: z.string().min(1).max(280).optional(),
  reason: z.string().min(1).max(160).optional(),
});

const calibrateSchema = z.object({
  targetGold995Inr: z.number().positive().optional(),
  targetSilver999Inr: z.number().positive().optional(),
  apply: z.boolean().default(false),
});

function buildEngineBreakdowns(rateService: RateService, settings: PersistedSettings) {
  const snapshot = rateService.getLastMarketSnapshot();
  if (!snapshot) return null;

  const config = settingsToEngineConfig(settings);
  const output = calculateRates(snapshot, config);
  const gold24k = output.items.find((i) => i.id === 'GOLD_24K_995')!;
  const gold22k = output.items.find((i) => i.id === 'GOLD_22K')!;
  const silver999 = output.items.find((i) => i.id === 'SILVER_999_PETI')!;

  return {
    gold24k: gold24k.breakdown,
    gold22k: {
      derivedFrom24kUnrounded: gold24k.breakdown.unroundedFinalInr,
      ratioOf24k: settings.gold22kRatio,
      marginInr: settings.gold22kMarginInr,
      unroundedFinalInr: gold22k.breakdown.unroundedFinalInr,
      finalInr: gold22k.sell,
    },
    silver999: silver999.breakdown,
  };
}

export function createAdminRatesRouter(
  repo: AppRepository,
  rateService: RateService
): Router {
  const router = Router();
  const requireAdmin = createAdminMiddleware(repo);

  router.use(requireAdmin);

  router.get('/settings', async (_req, res) => {
    const [settings, audits, rates] = await Promise.all([
      repo.getSettings(),
      repo.getRecentAudits(15),
      rateService.getLatestPayload(),
    ]);

    res.json({
      storageKind: repo.kind,
      settings,
      audits,
      rates,
      breakdowns: buildEngineBreakdowns(rateService, settings),
    });
  });

  router.put('/settings', async (req: AuthenticatedAdminRequest, res) => {
    const parsed = updateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid settings payload', details: parsed.error.flatten() });
      return;
    }

    const { reason, ...patch } = parsed.data;
    const updated = await repo.updateSettings(patch, {
      adminUserId: req.admin!.id,
      adminEmail: req.admin!.email,
      reason: reason ?? 'Updated price engine settings from Admin Panel',
    });

    const rates = await rateService.refresh({ reuseCachedSpot: true });
    const audits = await repo.getRecentAudits(15);

    res.json({
      storageKind: repo.kind,
      settings: updated,
      audits,
      rates,
      breakdowns: buildEngineBreakdowns(rateService, updated),
    });
  });

  router.post('/calibrate', async (req: AuthenticatedAdminRequest, res) => {
    const parsed = calibrateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid calibration payload', details: parsed.error.flatten() });
      return;
    }

    if (!parsed.data.targetGold995Inr && !parsed.data.targetSilver999Inr) {
      res.status(400).json({
        error: 'Provide at least one target benchmark (targetGold995Inr or targetSilver999Inr).',
      });
      return;
    }

    await rateService.getLatestPayload();
    const snapshot = rateService.getLastMarketSnapshot();
    if (!snapshot) {
      res.status(503).json({ error: 'Market snapshot unavailable for calibration.' });
      return;
    }

    const settings = await repo.getSettings();
    const engineConfig = settingsToEngineConfig(settings);

    const goldCal = parsed.data.targetGold995Inr
      ? calibrateAgainstBenchmark(
          parsed.data.targetGold995Inr,
          snapshot.gold.ask,
          snapshot.usdInr,
          10,
          engineConfig.gold24k995
        )
      : null;

    const silverCal = parsed.data.targetSilver999Inr
      ? calibrateAgainstBenchmark(
          parsed.data.targetSilver999Inr,
          snapshot.silver.ask,
          snapshot.usdInr,
          1000,
          engineConfig.silver999Peti
        )
      : null;

    let updatedSettings = settings;
    let updatedRates = null;

    if (parsed.data.apply) {
      const targetNotes = [
        parsed.data.targetGold995Inr
          ? `Gold ₹${parsed.data.targetGold995Inr.toLocaleString('en-IN')}`
          : null,
        parsed.data.targetSilver999Inr
          ? `Silver ₹${parsed.data.targetSilver999Inr.toLocaleString('en-IN')}`
          : null,
      ]
        .filter(Boolean)
        .join(', ');

      updatedSettings = await repo.updateSettings(
        {
          ...(goldCal ? { goldLocalBasisPct: goldCal.impliedLocalBasisPct } : {}),
          ...(silverCal ? { silverLocalBasisPct: silverCal.impliedLocalBasisPct } : {}),
        },
        {
          adminUserId: req.admin!.id,
          adminEmail: req.admin!.email,
          reason: targetNotes
            ? `Calibrated local basis to Himanshu benchmark (${targetNotes})`
            : 'Calibrated local basis to Himanshu Bullion benchmark',
        }
      );
      updatedRates = await rateService.refresh({ reuseCachedSpot: true });
    }

    const audits = parsed.data.apply ? await repo.getRecentAudits(15) : undefined;

    res.json({
      applied: parsed.data.apply,
      storageKind: repo.kind,
      goldCalibration: goldCal,
      silverCalibration: silverCal,
      settings: updatedSettings,
      audits,
      rates: updatedRates,
      breakdowns: buildEngineBreakdowns(rateService, updatedSettings),
    });
  });

  router.post('/stats/reset-today', async (_req: AuthenticatedAdminRequest, res) => {
    const rates = await rateService.resetTodayStats();
    const settings = await repo.getSettings();
    res.json({
      storageKind: repo.kind,
      rates,
      settings,
      breakdowns: buildEngineBreakdowns(rateService, settings),
    });
  });

  return router;
}
