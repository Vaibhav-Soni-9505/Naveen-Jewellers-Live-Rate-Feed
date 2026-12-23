import dns from 'node:dns';
import 'dotenv/config';
import { createApp } from './app.js';

// Prefer IPv4 DNS resolution to prevent Windows/ISP IPv6 stalls causing Node `fetch failed` timeouts
dns.setDefaultResultOrder('ipv4first');
import { createMarketProvider } from './priceEngine/providers/index.js';
import { createRepositoryFromEnv } from './repositories/index.js';

const port = Number(process.env.PORT ?? 4000);
const pollIntervalMs = Number(process.env.POLL_INTERVAL_MS ?? 15_000);

const repo = createRepositoryFromEnv();
const provider = createMarketProvider();

const { app, rateService } = createApp({
  repo,
  provider,
  pollIntervalMs,
});

rateService.start();

const server = app.listen(port, () => {
  const cadenceLabel = provider.startStream ? 'stream=1000ms' : `poll=${pollIntervalMs}ms`;
  console.log(
    `Naveen Jewellers backend listening on http://localhost:${port} | storage=${repo.kind} | provider=${provider.name} | ${cadenceLabel}`
  );
});

function shutdown(): void {
  rateService.stop();
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
