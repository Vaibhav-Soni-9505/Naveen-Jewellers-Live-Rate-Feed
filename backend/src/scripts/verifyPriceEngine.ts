import 'dotenv/config';
import {
  calculateRates,
  calibrateAgainstBenchmark,
  getDefaultConfigFromEnv,
} from '../priceEngine/priceEngine.js';
import { createMarketProvider } from '../priceEngine/providers/index.js';
import { HIMANSHU_OBSERVED_BENCHMARKS } from '../priceEngine/providers/mockProvider.js';

function getArgValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return undefined;
  return process.argv[idx + 1];
}

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

async function main(): Promise<void> {
  const config = getDefaultConfigFromEnv();
  const forceSnapshot = hasFlag('--snapshot');
  const requestedProvider = forceSnapshot
    ? 'snapshot'
    : getArgValue('--provider') ?? process.env.MARKET_PROVIDER ?? 'gold-api.com';

  const provider = createMarketProvider(requestedProvider);

  let benchmarkGold = Number(getArgValue('--hb-gold'));
  let benchmarkSilver = Number(getArgValue('--hb-silver'));

  if (provider.name === 'snapshot-mock') {
    if (!Number.isFinite(benchmarkGold)) {
      benchmarkGold = HIMANSHU_OBSERVED_BENCHMARKS.gold995JdrSell;
    }
    if (!Number.isFinite(benchmarkSilver)) {
      benchmarkSilver = HIMANSHU_OBSERVED_BENCHMARKS.silver999PetiSell;
    }
  }

  console.log(`Fetching spot quotes via provider: ${provider.name}...`);
  const snapshot = await provider.fetchSnapshot();
  const output = calculateRates(snapshot, config);

  console.log('\n=== MARKET INPUTS ===');
  console.log(`Gold Spot (USD/oz):   Bid ${output.spot.goldUsdBid} | Ask ${output.spot.goldUsdAsk} (${snapshot.gold.source})`);
  console.log(`Silver Spot (USD/oz): Bid ${output.spot.silverUsdBid} | Ask ${output.spot.silverUsdAsk} (${snapshot.silver.source})`);
  console.log(`USD / INR:            ${output.spot.usdInr} (${snapshot.fxSource})`);

  console.log('\n=== PRICE ENGINE CONFIG ===');
  console.log(JSON.stringify(config, null, 2));

  console.log('\n=== COMPUTED JODHPUR RATES ===');
  for (const item of output.items) {
    console.log(`\n[${item.id}] ${item.name} (${item.unitLabel})`);
    console.log(`  Subtitle: ${item.subtitle}`);
    console.log(`  SELL:     ₹${item.sell.toLocaleString('en-IN')}`);
    if (item.high !== null && item.low !== null) {
      console.log(`  High/Low: H ₹${item.high.toLocaleString('en-IN')} | L ₹${item.low.toLocaleString('en-IN')}`);
    }
    if (item.tChange !== null) {
      const sign = item.tChange >= 0 ? '+' : '';
      console.log(`  T-Change: ${sign}${item.tChange}`);
    }
    if (item.id !== 'GOLD_22K') {
      const b = item.breakdown;
      console.log(
        `  Breakdown: Raw ₹${b.rawInr} -> +Duty ₹${b.afterDutyInr} -> +Basis ₹${b.afterLocalBasisInr} -> Purity ₹${b.afterPurityInr} -> PreGST ₹${b.preGstInr} -> +GST(₹${b.gstAmountInr}) = ₹${b.unroundedFinalInr}`
      );
    } else {
      console.log(
        `  Breakdown: ${(config.gold22k.ratioOf24k * 100).toFixed(2)}% of 24K + ₹${config.gold22k.marginInr} = ₹${item.breakdown.unroundedFinalInr}`
      );
    }
  }

  if (Number.isFinite(benchmarkGold) || Number.isFinite(benchmarkSilver)) {
    console.log('\n=== CALIBRATION VS HIMANSHU BULLION ===');
    if (Number.isFinite(benchmarkGold)) {
      const cal = calibrateAgainstBenchmark(
        benchmarkGold,
        snapshot.gold.ask,
        snapshot.usdInr,
        10,
        config.gold24k995
      );
      console.log(
        `Gold 24K 995 -> Engine: ₹${cal.currentFinalInr} | Himanshu: ₹${benchmarkGold} | Diff: ₹${cal.differenceInr}`
      );
      console.log(
        `  -> To match exact rupee: set GOLD_SHOP_MARGIN_INR=${cal.recommendedShopMarginInr} OR GOLD_LOCAL_BASIS_PCT=${cal.impliedLocalBasisPct}`
      );
    }
    if (Number.isFinite(benchmarkSilver)) {
      const cal = calibrateAgainstBenchmark(
        benchmarkSilver,
        snapshot.silver.ask,
        snapshot.usdInr,
        1000,
        config.silver999Peti
      );
      console.log(
        `Silver 999   -> Engine: ₹${cal.currentFinalInr} | Himanshu: ₹${benchmarkSilver} | Diff: ₹${cal.differenceInr}`
      );
      console.log(
        `  -> To match exact rupee: set SILVER_SHOP_MARGIN_INR=${cal.recommendedShopMarginInr} OR SILVER_LOCAL_BASIS_PCT=${cal.impliedLocalBasisPct}`
      );
    }
  }
}

main().catch((err) => {
  console.error('Verification failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
