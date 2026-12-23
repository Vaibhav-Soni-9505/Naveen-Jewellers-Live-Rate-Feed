import express, { Router } from 'express';
import { z } from 'zod';
import { NAVEEN_JEWELLERS_INFO, getIstStatus } from '../config/shopInfo.js';
import type { AppRepository } from '../repositories/types.js';
import {
  calculateNewJewelleryQuote,
  calculateOldJewelleryValuation,
} from '../services/calculatorService.js';
import type { RateService } from '../services/rateService.js';

const newQuoteSchema = z.object({
  itemId: z.enum(['GOLD_24K_995', 'GOLD_22K', 'SILVER_999_PETI']),
  weightValue: z.number().positive().max(100_000),
  weightUnit: z.enum(['gram', 'tola']).default('gram'),
  makingChargeType: z.enum(['percent', 'per_gram', 'flat']).default('percent'),
  makingChargeValue: z.number().min(0).max(1_000_000).default(10),
  stoneChargesInr: z.number().min(0).max(10_000_000).default(0),
});

const oldValuationSchema = z.object({
  metal: z.enum(['GOLD', 'SILVER']),
  weightGrams: z.number().positive().max(100_000),
  purityPct: z.number().min(1).max(100),
  deductionPct: z.number().min(0).max(25).default(2),
});

export function createPublicRouter(rateService: RateService, repo: AppRepository): Router {
  const router = Router();

  router.get('/shop', async (_req, res) => {
    const settings = await repo.getSettings();
    const ist = getIstStatus();
    res.json({
      ...NAVEEN_JEWELLERS_INFO,
      noticeBanner: settings.noticeBanner,
      status: ist,
    });
  });

  const handleRatesSnapshot = async (_req: unknown, res: express.Response) => {
    try {
      const payload = await rateService.getLatestPayload();
      res.json(payload);
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Unable to fetch live rates.',
      });
    }
  };

  const handleRatesStream = (req: express.Request, res: express.Response) => {
    rateService.addSseClient(res);
    req.on('close', () => {
      if (!res.writableEnded) {
        res.end();
      }
    });
  };

  router.get('/rates', handleRatesSnapshot);
  router.get('/rates/snapshot', handleRatesSnapshot);
  router.get('/stream', handleRatesStream);
  router.get('/rates/stream', handleRatesStream);

  router.post('/calculate/new', async (req, res) => {
    const parsed = newQuoteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid quote input', details: parsed.error.flatten() });
      return;
    }

    try {
      const [payload, settings] = await Promise.all([
        rateService.getLatestPayload(),
        repo.getSettings(),
      ]);
      const item = payload.items.find((i) => i.id === parsed.data.itemId);
      if (!item) {
        res.status(404).json({ error: 'Selected metal rate unavailable.' });
        return;
      }

      const unitGrams = item.unitLabel === '1kg' ? 1000 : 10;
      const result = calculateNewJewelleryQuote({
        liveRatePerUnitInr: item.sell,
        unitGrams,
        weightValue: parsed.data.weightValue,
        weightUnit: parsed.data.weightUnit,
        makingChargeType: parsed.data.makingChargeType,
        makingChargeValue: parsed.data.makingChargeValue,
        stoneChargesInr: parsed.data.stoneChargesInr,
        gstPct: settings.gstPct,
      });

      res.json({
        itemId: item.id,
        itemName: item.name,
        liveRatePerUnitInr: item.sell,
        gstPct: settings.gstPct,
        quote: result,
        computedAt: payload.updatedAt,
      });
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Failed to calculate quote.',
      });
    }
  });

  router.post('/calculate/old', async (req, res) => {
    const parsed = oldValuationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid valuation input', details: parsed.error.flatten() });
      return;
    }

    try {
      const [payload, settings] = await Promise.all([
        rateService.getLatestPayload(),
        repo.getSettings(),
      ]);
      const targetId = parsed.data.metal === 'GOLD' ? 'GOLD_24K_995' : 'SILVER_999_PETI';
      const item = payload.items.find((i) => i.id === targetId);
      if (!item) {
        res.status(404).json({ error: 'Base metal rate unavailable.' });
        return;
      }

      const unitGrams = item.unitLabel === '1kg' ? 1000 : 10;
      const valuation = calculateOldJewelleryValuation({
        liveBaseRateInr: item.sell,
        unitGrams,
        weightGrams: parsed.data.weightGrams,
        purityPct: parsed.data.purityPct,
        deductionPct: parsed.data.deductionPct,
        gstPct: settings.gstPct,
      });

      res.json({
        metal: parsed.data.metal,
        referenceItemName: item.name,
        referenceRatePerUnitInr: item.sell,
        valuation,
        computedAt: payload.updatedAt,
      });
    } catch (error) {
      res.status(502).json({
        error: error instanceof Error ? error.message : 'Failed to calculate old jewellery valuation.',
      });
    }
  });

  return router;
}
