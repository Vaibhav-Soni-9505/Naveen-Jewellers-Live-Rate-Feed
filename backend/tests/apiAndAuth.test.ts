import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { SnapshotMockProvider } from '../src/priceEngine/providers/mockProvider.js';
import { GoldApiComProvider } from '../src/priceEngine/providers/goldApiComProvider.js';
import { formatNetworkError } from '../src/priceEngine/providers/networkError.js';
import { SiftingProvider, type MinimalWebSocket } from '../src/priceEngine/providers/siftingProvider.js';
import { MemoryRepository } from '../src/repositories/memoryRepository.js';
import {
  RateService,
  isGlobalBullionWeekendClosed,
  isGlobalDailyMaintenanceBreak,
} from '../src/services/rateService.js';
import {
  calculateNewJewelleryQuote,
  calculateOldJewelleryValuation,
} from '../src/services/calculatorService.js';

describe('Calculators, Admin Auth, Settings & SSE Stream', () => {
  let baseUrl = '';
  let closeServer: () => Promise<void>;
  let repo: MemoryRepository;

  before(async () => {
    repo = new MemoryRepository();
    const passwordHash = await bcrypt.hash('TestAdmin123!', 10);
    await repo.upsertAdminUser({
      email: 'owner@naveenjewellers.in',
      name: 'Naveen Owner',
      passwordHash,
    });

    const { app, rateService } = createApp({
      repo,
      provider: new SnapshotMockProvider(),
      pollIntervalMs: 60_000,
    });

    await rateService.refresh();

    const server = app.listen(0);
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
    closeServer = async () => {
      rateService.stop();
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    };
  });

  after(async () => {
    await closeServer();
  });

  it('calculates new jewellery quote without double-charging 3% GST', () => {
    // 10g at ₹1,03,000 incl 3% GST -> ex-GST metal = ₹1,00,000; 10% making = ₹10,000 -> taxable = ₹1,10,000; +3% GST = ₹1,13,300
    const quote = calculateNewJewelleryQuote({
      liveRatePerUnitInr: 103_000,
      unitGrams: 10,
      weightValue: 10,
      weightUnit: 'gram',
      makingChargeType: 'percent',
      makingChargeValue: 10,
      stoneChargesInr: 0,
      gstPct: 3,
    });
    assert.equal(quote.metalValueExGst, 100_000);
    assert.equal(quote.makingChargesExGst, 10_000);
    assert.equal(quote.gstAmount, 3_300);
    assert.equal(quote.finalPayableInr, 113_300);
  });

  it('calculates old jewellery exchange valuation accurately', () => {
    const val = calculateOldJewelleryValuation({
      liveBaseRateInr: 103_000,
      unitGrams: 10,
      weightGrams: 10,
      purityPct: 91.6,
      deductionPct: 1.6,
      gstPct: 3,
    });
    // Ex-GST rate = ₹10,000/g; net purity = 90% -> 9g pure -> ₹90,000
    assert.equal(val.effectivePureGrams, 9);
    assert.equal(val.estimatedValueInr, 90_000);
  });

  it('rejects unauthenticated access to admin routes', async () => {
    const res = await fetch(`${baseUrl}/api/admin/settings`);
    assert.equal(res.status, 401);
  });

  it('authenticates admin via HttpOnly cookie, streams SSE updates on margin change, and revokes session on logout', async () => {
    // 1. Login
    const loginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'owner@naveenjewellers.in',
        password: 'TestAdmin123!',
      }),
    });
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get('set-cookie');
    assert.ok(setCookie && setCookie.includes('nj_admin_session='));
    const cookieHeader = setCookie.split(';')[0];

    // 2. Verify /me works
    const meRes = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(meRes.status, 200);
    const meJson = (await meRes.json()) as { admin: { email: string } };
    assert.equal(meJson.admin.email, 'owner@naveenjewellers.in');

    // 3. Connect SSE stream and verify initial frame + live broadcast when margin updates
    const abort = new AbortController();
    const sseRes = await fetch(`${baseUrl}/api/rates/stream`, { signal: abort.signal });
    assert.equal(sseRes.status, 200);
    assert.ok(sseRes.headers.get('content-type')?.includes('text/event-stream'));

    const reader = sseRes.body!.getReader();
    const decoder = new TextDecoder();

    const readNextRatesEvent = async (): Promise<{ items: Array<{ id: string; sell: number }> }> => {
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) throw new Error('SSE stream ended unexpectedly');
        buffer += decoder.decode(value, { stream: true });
        const marker = buffer.indexOf('\n\n');
        if (marker !== -1) {
          const frame = buffer.slice(0, marker);
          const dataLine = frame
            .split('\n')
            .find((line) => line.startsWith('data: '));
          if (dataLine) {
            return JSON.parse(dataLine.slice('data: '.length));
          }
          buffer = buffer.slice(marker + 2);
        }
      }
    };

    const initialEvent = await readNextRatesEvent();
    const initial24k = initialEvent.items.find((i) => i.id === 'GOLD_24K_995')!.sell;

    // 4. Update shop margin via authenticated PUT /api/admin/settings
    const updateRes = await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
      },
      body: JSON.stringify({
        goldShopMarginInr: 1000,
        reason: 'Festival margin test',
      }),
    });
    assert.equal(updateRes.status, 200);

    const pushedEvent = await readNextRatesEvent();
    const updated24k = pushedEvent.items.find((i) => i.id === 'GOLD_24K_995')!.sell;
    assert.equal(updated24k - initial24k, 1030); // +₹1000 pre-GST + 3% GST = +₹1030

    await reader.cancel().catch(() => {});
    abort.abort();

    // 5. Logout & verify token revocation
    const logoutRes = await fetch(`${baseUrl}/api/admin/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(logoutRes.status, 200);

    const meAfterLogout = await fetch(`${baseUrl}/api/admin/auth/me`, {
      headers: { Cookie: cookieHeader },
    });
    assert.equal(meAfterLogout.status, 401);
  });

  it('calibrates local basis against Himanshu benchmark via admin endpoint', async () => {
    const loginRes = await fetch(`${baseUrl}/api/admin/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'owner@naveenjewellers.in',
        password: 'TestAdmin123!',
      }),
    });
    const cookieHeader = loginRes.headers.get('set-cookie')!.split(';')[0];

    const calResWithMargin = await fetch(`${baseUrl}/api/admin/calibrate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
      },
      body: JSON.stringify({
        targetGold995Inr: 129195,
        targetSilver999Inr: 154031,
        apply: true,
      }),
    });
    assert.equal(calResWithMargin.status, 200);
    const calWithMarginJson = (await calResWithMargin.json()) as {
      breakdowns: { gold24k: { finalInr: number }; silver999: { finalInr: number } };
    };
    // Even with ₹1000 goldShopMarginInr active from previous test, final price hits benchmark exactly
    assert.ok(Math.abs(calWithMarginJson.breakdowns.gold24k.finalInr - 129195) <= 1);
    assert.ok(Math.abs(calWithMarginJson.breakdowns.silver999.finalInr - 154031) <= 1);

    // Reset gold margin back to 0 and calibrate baseline Jodhpur local basis
    await fetch(`${baseUrl}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader },
      body: JSON.stringify({ goldShopMarginInr: 0, reason: 'Reset margin for baseline test' }),
    });

    const calRes = await fetch(`${baseUrl}/api/admin/calibrate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
      },
      body: JSON.stringify({
        targetGold995Inr: 129195,
        targetSilver999Inr: 154031,
        apply: true,
      }),
    });
    assert.equal(calRes.status, 200);
    const calJson = (await calRes.json()) as {
      applied: boolean;
      storageKind: string;
      goldCalibration: { impliedLocalBasisPct: number };
      silverCalibration: { impliedLocalBasisPct: number };
      breakdowns: {
        gold24k: { finalInr: number };
        gold22k: { finalInr: number; ratioOf24k: number };
        silver999: { finalInr: number };
      };
    };
    assert.equal(calJson.applied, true);
    assert.equal(calJson.storageKind, 'memory');
    assert.ok(calJson.goldCalibration.impliedLocalBasisPct > 0);
    assert.ok(calJson.silverCalibration.impliedLocalBasisPct > 0);
    assert.ok(calJson.breakdowns.gold24k.finalInr > 0);
    assert.ok(calJson.breakdowns.silver999.finalInr > 0);
    assert.equal(calJson.breakdowns.gold22k.ratioOf24k, 0.925);

    const resetStatsRes = await fetch(`${baseUrl}/api/admin/stats/reset-today`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
    });
    assert.equal(resetStatsRes.status, 200);
    const resetStatsJson = (await resetStatsRes.json()) as {
      rates: { items: Array<{ sell: number; high: number; low: number }> };
    };
    for (const item of resetStatsJson.rates.items) {
      assert.equal(item.high, item.sell);
      assert.equal(item.low, item.sell);
    }
  });

  it('throttles weekend polling and protects chart history when upstream feed is stale', async () => {
    // Friday 21:00 UTC -> weekday active; Saturday 10:00 UTC & Sunday 10:00 UTC -> weekend closed
    assert.equal(isGlobalBullionWeekendClosed(new Date('2026-12-18T21:00:00Z')), false);
    assert.equal(isGlobalBullionWeekendClosed(new Date('2026-12-18T22:30:00Z')), true);
    assert.equal(isGlobalBullionWeekendClosed(new Date('2026-12-19T10:00:00Z')), true);
    assert.equal(isGlobalBullionWeekendClosed(new Date('2026-12-20T10:00:00Z')), true);
    assert.equal(isGlobalBullionWeekendClosed(new Date('2026-12-20T22:30:00Z')), false);

    let stale = false;
    const mock = new SnapshotMockProvider();
    const service = new RateService({
      repo: new MemoryRepository(),
      pollIntervalMs: 15_000,
      provider: {
        name: 'test-provider',
        async fetchSnapshot() {
          const snap = await mock.fetchSnapshot();
          return stale
            ? { ...snap, isStale: true, staleReason: 'Timeout' }
            : { ...snap, fetchedAt: new Date().toISOString(), isStale: false };
        },
      },
    });

    const live1 = await service.refresh();
    assert.equal(live1.feedHealth.status, 'live');
    assert.equal(live1.feedHealth.isStale, false);
    assert.equal(live1.items[0].history.length, 1);

    stale = true;
    const stalePayload = await service.refresh();
    assert.equal(stalePayload.feedHealth.status, 'stale');
    assert.equal(stalePayload.feedHealth.isStale, true);
    // Graph history must NOT append stale outage repeats
    assert.equal(stalePayload.items[0].history.length, 1);

    // Stops blinking on weekend closure & when unchanged for 3+ weekday polls
    const weekendService = new RateService({
      repo: new MemoryRepository(),
      now: () => new Date('2026-12-19T10:00:00Z'), // Saturday
      provider: {
        name: 'test-provider',
        async fetchSnapshot() {
          const snap = await mock.fetchSnapshot();
          return { ...snap, fetchedAt: '2026-12-19T10:00:00Z', isStale: false };
        },
      },
    });
    const wknd = await weekendService.refresh();
    assert.equal(wknd.feedHealth.isWeekendOffHours, true);
    assert.equal(wknd.items[0].isChanging, false);
    assert.equal(wknd.items[0].direction, 'same');

    let spotPrice = 3700;
    const weekdayService = new RateService({
      repo: new MemoryRepository(),
      now: () => new Date('2026-12-18T10:00:00Z'), // Friday
      provider: {
        name: 'test-provider',
        async fetchSnapshot() {
          const snap = await mock.fetchSnapshot();
          return {
            ...snap,
            gold: { ...snap.gold, price: spotPrice, bid: spotPrice, ask: spotPrice },
            fetchedAt: '2026-12-18T10:00:00Z',
            isStale: false,
          };
        },
      },
    });
    await weekdayService.refresh();
    spotPrice = 3715;
    const moved = await weekdayService.refresh();
    assert.equal(moved.items[0].isChanging, true);
    assert.equal(moved.items[0].direction, 'up');

    await weekdayService.refresh(); // 1st unchanged
    await weekdayService.refresh(); // 2nd unchanged
    const settled = await weekdayService.refresh(); // 3rd unchanged -> stops blinking & skips duplicate chart points
    assert.equal(settled.items[0].isChanging, false);
    assert.equal(settled.items[0].direction, 'same');
    assert.equal(settled.items[0].history.length, 2); // Only the 2 distinct prices recorded

    // Resumes blinking automatically when fresh data arrives the next day after daily break
    assert.equal(isGlobalDailyMaintenanceBreak(new Date('2026-12-17T22:15:00Z')), true);
    let breakClock = new Date('2026-12-17T22:15:00Z'); // Thursday daily break (3:45 AM IST)
    let breakSpot = 3715;
    const dailyBreakService = new RateService({
      repo: new MemoryRepository(),
      now: () => breakClock,
      pollIntervalMs: 15_000,
      provider: {
        name: 'test-provider',
        async fetchSnapshot() {
          const snap = await mock.fetchSnapshot();
          return {
            ...snap,
            gold: { ...snap.gold, price: breakSpot, bid: breakSpot, ask: breakSpot },
            fetchedAt: breakClock.toISOString(),
            isStale: false,
          };
        },
      },
    });
    const duringBreak = await dailyBreakService.refresh();
    assert.equal(duringBreak.items[0].isChanging, false);
    assert.equal(dailyBreakService.getEffectivePollIntervalMs(), 60_000);

    // Next session opens with new price -> wakes immediately at 15s polling and blinks green
    breakClock = new Date('2026-12-18T03:45:00Z'); // Friday 9:15 AM IST
    breakSpot = 3735;
    const nextDay = await dailyBreakService.refresh();
    assert.equal(nextDay.items[0].isChanging, true);
    assert.equal(nextDay.items[0].direction, 'up');
    assert.equal(dailyBreakService.getEffectivePollIntervalMs(), 15_000);
  });

  it('extracts underlying network causes from fetch failed errors and retries transient upstream hiccups', async () => {
    const wrapped = new TypeError('fetch failed', {
      cause: Object.assign(new Error('getaddrinfo ENOTFOUND api.gold-api.com'), {
        code: 'ENOTFOUND',
      }),
    });
    const formatted = formatNetworkError(wrapped);
    assert.ok(formatted.includes('fetch failed'));
    assert.ok(formatted.includes('ENOTFOUND'));

    const agg = new TypeError('fetch failed', {
      cause: new AggregateError(
        [
          Object.assign(new Error('connect ETIMEDOUT'), { code: 'ETIMEDOUT' }),
          Object.assign(new Error('connect EHOSTUNREACH'), { code: 'EHOSTUNREACH' }),
        ],
        'AggregateError'
      ),
    });
    const aggFormatted = formatNetworkError(agg);
    assert.ok(aggFormatted.includes('ETIMEDOUT'));

    // Mock global fetch temporarily to fail once with ECONNRESET and recover cleanly on retry
    const originalFetch = globalThis.fetch;
    let xauCalls = 0;
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('/price/XAU')) {
        xauCalls += 1;
        if (xauCalls === 1) {
          throw new TypeError('fetch failed', {
            cause: Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' }),
          });
        }
        return new Response(
          JSON.stringify({
            currency: 'USD',
            name: 'Gold',
            price: 3650,
            symbol: 'XAU',
            updatedAt: '2026-12-18T10:40:00Z',
          }),
          { status: 200 }
        );
      }
      if (url.includes('/price/XAG')) {
        return new Response(
          JSON.stringify({
            currency: 'USD',
            name: 'Silver',
            price: 42.5,
            symbol: 'XAG',
            updatedAt: '2026-12-18T10:40:00Z',
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ rates: { INR: 92.4 } }), { status: 200 });
    }) as typeof fetch;

    try {
      const provider = new GoldApiComProvider({ cacheTtlMs: 0, cacheFilePath: false });
      const snap = await provider.fetchSnapshot();
      assert.equal(snap.isStale, false);
      assert.equal(snap.gold.price, 3650);
      assert.equal(snap.silver.price, 42.5);
      assert.equal(xauCalls, 2);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('streams Sifting.io WebSocket ticks, persists last rates, reconnects, and serves throttled /api/stream SSE', async () => {
    class MockWs extends EventEmitter implements MinimalWebSocket {
      readyState = 0;
      sent: string[] = [];
      send(data: string): void {
        this.sent.push(data);
      }
      close(): void {
        this.readyState = 3;
      }
      open(): void {
        this.readyState = 1;
        this.emit('open');
      }
    }

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nj-sifting-test-'));
    const cacheFile = path.join(tmpDir, 'last-spot.json');
    const sockets: Array<{ url: string; ws: MockWs }> = [];

    const provider = new SiftingProvider({
      apiKey: 'test-sifting-key',
      cacheFilePath: cacheFile,
      reconnectDelayMs: 40,
      fxFallbackIntervalMs: 60_000,
      fxFetcher: async () => ({ rate: 92.35, source: 'rest-fallback' }),
      wsFactory: (url) => {
        const ws = new MockWs();
        sockets.push({ url, ws });
        return ws;
      },
    });

    let tickNotifications = 0;
    provider.startStream(() => {
      tickNotifications += 1;
    });

    assert.equal(sockets.length, 1);
    assert.equal(sockets[0].url, 'wss://stream.sifting.io/ws/v1?key=test-sifting-key');

    sockets[0].ws.open();
    assert.deepEqual(
      sockets[0].ws.sent.map((raw) => JSON.parse(raw)),
      [
        { op: 'subscribe', product: 'com', symbols: ['XAUUSD', 'XAGUSD'] },
        { op: 'subscribe', product: 'fx', symbols: ['USDINR'] },
      ]
    );

    const nowMs = Date.now();
    sockets[0].ws.emit(
      'message',
      JSON.stringify({ f: 'tick', s: 'USDINR', b: 92.31, a: 92.33, p: 92.32, t: nowMs })
    );
    sockets[0].ws.emit(
      'message',
      JSON.stringify({ f: 'tick', s: 'XAUUSD', b: 3650.1, a: 3650.4, p: 3650.25, t: nowMs })
    );
    sockets[0].ws.emit(
      'message',
      JSON.stringify({ f: 'tick', s: 'XAGUSD', b: 42.55, a: 42.6, p: 42.57, t: nowMs })
    );

    assert.ok(tickNotifications >= 1);
    const snap = await provider.fetchSnapshot();
    assert.equal(snap.gold.bid, 3650.1);
    assert.equal(snap.gold.ask, 3650.4);
    assert.equal(snap.silver.ask, 42.6);
    assert.equal(snap.usdInr, 92.32);
    assert.equal(snap.fxSource, 'sifting.io');

    // Verify reconnect after close creates a fresh socket cleanly
    sockets[0].ws.emit('close', 1006, Buffer.from('drop'));
    await new Promise((r) => setTimeout(r, 80));
    assert.equal(sockets.length, 2);

    provider.stopStream();

    // Verify startup persistence survives restarts/weekend closures without ₹0 rates
    const restartedProvider = new SiftingProvider({
      apiKey: 'test-sifting-key',
      cacheFilePath: cacheFile,
      fxFetcher: async () => ({ rate: 92.35, source: 'rest-fallback' }),
      wsFactory: (url) => {
        const ws = new MockWs();
        sockets.push({ url, ws });
        return ws;
      },
    });
    const persistedSnap = await restartedProvider.fetchSnapshot();
    assert.equal(persistedSnap.gold.ask, 3650.4);
    assert.equal(persistedSnap.silver.ask, 42.6);
    assert.equal(persistedSnap.usdInr, 92.32);

    // Verify /api/rates and /api/stream SSE headers + burst throttling
    const streamRepo = new MemoryRepository();
    let emitStreamTick: () => void = () => {};
    let mockGoldPrice = 3650;
    let snapshotCalls = 0;
    const streamAppCtx = createApp({
      repo: streamRepo,
      pollIntervalMs: 60_000,
      provider: {
        name: 'sifting.io',
        startStream(onTick) {
          emitStreamTick = onTick;
        },
        stopStream() {
          emitStreamTick = () => {};
        },
        async fetchSnapshot() {
          snapshotCalls += 1;
          return {
            gold: { metal: 'XAU', bid: mockGoldPrice, ask: mockGoldPrice, price: mockGoldPrice, timestamp: 1, source: 'sifting.io' },
            silver: { metal: 'XAG', bid: 42.6, ask: 42.6, price: 42.6, timestamp: 1, source: 'sifting.io' },
            usdInr: 92.32,
            fxSource: 'sifting.io',
            fetchedAt: new Date().toISOString(),
            isStale: false,
          };
        },
      },
    });
    // Override private throttle cleanly for fast unit test via RateService instance on /api/rates & /api/stream
    streamAppCtx.rateService.start();
    const server = streamAppCtx.app.listen(0);
    const addr = server.address() as AddressInfo;
    const streamBase = `http://127.0.0.1:${addr.port}`;

    try {
      const ratesAliasRes = await fetch(`${streamBase}/api/rates`);
      assert.equal(ratesAliasRes.status, 200);
      const ratesJson = (await ratesAliasRes.json()) as { items: Array<{ sell: number }> };
      assert.equal(ratesJson.items.length, 3);

      const abort = new AbortController();
      const sseAliasRes = await fetch(`${streamBase}/api/stream`, { signal: abort.signal });
      assert.equal(sseAliasRes.status, 200);
      assert.ok(sseAliasRes.headers.get('content-type')?.includes('text/event-stream'));
      assert.equal(sseAliasRes.headers.get('x-accel-buffering'), 'no');
      assert.ok(sseAliasRes.headers.get('cache-control')?.includes('no-cache'));

      const reader = sseAliasRes.body!.getReader();
      const firstChunk = await reader.read();
      assert.ok(new TextDecoder().decode(firstChunk.value).includes('event: rates'));

      // Fire 4 rapid ticks within 10ms -> throttled cleanly by 1000ms limit (at most 1 immediate dispatch during burst)
      const callsBeforeBurst = snapshotCalls;
      mockGoldPrice = 3655;
      emitStreamTick();
      mockGoldPrice = 3660;
      emitStreamTick();
      mockGoldPrice = 3665;
      emitStreamTick();
      mockGoldPrice = 3670;
      emitStreamTick();
      await new Promise((r) => setTimeout(r, 30));
      assert.ok(snapshotCalls - callsBeforeBurst <= 1);

      await reader.cancel().catch(() => {});
      abort.abort();
    } finally {
      streamAppCtx.rateService.stop();
      server.closeAllConnections?.();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('persists last valid spot to repository and recovers on cold restart during upstream outage', async () => {
    const dbRepo = new MemoryRepository();
    const mock = new SnapshotMockProvider();

    const firstBoot = new RateService({
      repo: dbRepo,
      provider: {
        name: 'sifting.io',
        async fetchSnapshot() {
          const s = await mock.fetchSnapshot();
          return { ...s, fetchedAt: new Date().toISOString(), isStale: false };
        },
      },
    });
    const firstPayload = await firstBoot.refresh();
    assert.ok(firstPayload.items[0].sell > 0);
    await new Promise((r) => setTimeout(r, 20));
    const saved = await dbRepo.getLastMarketSpot();
    assert.ok(saved !== null);
    assert.equal(saved.provider, 'sifting.io');

    // Simulate cold server restart while upstream hasn't delivered a tick yet
    const rebooted = new RateService({
      repo: dbRepo,
      provider: {
        name: 'sifting.io',
        async fetchSnapshot() {
          throw new Error('Waiting for initial Sifting.io WebSocket tick');
        },
      },
    });
    const recoveredPayload = await rebooted.refresh();
    assert.equal(recoveredPayload.items[0].sell, firstPayload.items[0].sell);
    assert.equal(recoveredPayload.feedHealth.isStale, true);
  });
});
