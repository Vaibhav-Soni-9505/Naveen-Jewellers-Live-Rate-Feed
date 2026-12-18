import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import type { MarketDataProvider } from './priceEngine/providers/types.js';
import type { AppRepository } from './repositories/types.js';
import { createAdminAuthRouter } from './routes/adminAuth.js';
import { createAdminRatesRouter } from './routes/adminRates.js';
import { createPublicRouter } from './routes/publicRoutes.js';
import { RateService } from './services/rateService.js';

export interface AppContext {
  app: Express;
  rateService: RateService;
}

export function createApp(options: {
  repo: AppRepository;
  provider: MarketDataProvider;
  pollIntervalMs?: number;
  corsOrigin?: string;
}): AppContext {
  const app = express();

  const corsOrigin = options.corsOrigin ?? process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  app.use(
    cors({
      origin: corsOrigin.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(cookieParser());

  const rateService = new RateService({
    provider: options.provider,
    repo: options.repo,
    pollIntervalMs: options.pollIntervalMs,
  });

  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      storage: options.repo.kind,
      provider: options.provider.name,
      pollIntervalMs: rateService.getEffectivePollIntervalMs(),
      feedHealth: rateService.getFeedHealth(),
      sseClients: rateService.getClientCount(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', createPublicRouter(rateService, options.repo));
  app.use('/api/admin/auth', createAdminAuthRouter(options.repo));
  app.use('/api/admin', createAdminRatesRouter(options.repo, rateService));

  return { app, rateService };
}
