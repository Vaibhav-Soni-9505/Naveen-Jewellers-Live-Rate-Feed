import type {
  ComputedRateItem,
  MarketSnapshot,
  MetalRuleConfig,
  PriceCalculationBreakdown,
  PriceEngineConfig,
  PriceEngineOutput,
} from './types.js';

export const TROY_OUNCE_IN_GRAMS = 31.1034768;

/**
 * Computes raw INR price for `weightGrams` from a USD/troy-ounce quote and USD/INR rate.
 */
export function spotUsdToRawInr(
  spotUsdPerOz: number,
  usdInr: number,
  weightGrams: number
): number {
  if (spotUsdPerOz <= 0 || usdInr <= 0 || weightGrams <= 0) {
    throw new Error('Spot price, USD/INR, and weightGrams must be positive numbers.');
  }
  return (spotUsdPerOz / TROY_OUNCE_IN_GRAMS) * weightGrams * usdInr;
}

/**
 * Applies Indian landed-cost pricing (import duty -> local basis -> purity -> shop margin -> GST).
 *
 * Order of operations is transparent and matches Indian bullion quoting:
 * 1. rawInr = (spotUsd / 31.1034768) * weightGrams * usdInr
 * 2. afterDutyInr = rawInr * (1 + importDutyPct / 100)
 * 3. afterLocalBasisInr = afterDutyInr * (1 + localBasisPct / 100)
 * 4. afterPurityInr = afterLocalBasisInr * purityFactor
 * 5. preGstInr = afterPurityInr + shopMarginInr
 * 6. finalInr = Math.round(preGstInr * (1 + gstPct / 100))
 */
export function computeMetalPrice(
  spotUsdPerOz: number,
  usdInr: number,
  weightGrams: number,
  rule: MetalRuleConfig
): PriceCalculationBreakdown {
  const rawInr = spotUsdToRawInr(spotUsdPerOz, usdInr, weightGrams);
  const afterDutyInr = rawInr * (1 + rule.importDutyPct / 100);
  const afterLocalBasisInr = afterDutyInr * (1 + rule.localBasisPct / 100);
  const afterPurityInr = afterLocalBasisInr * rule.purityFactor;
  const preGstInr = afterPurityInr + rule.shopMarginInr;
  const gstAmountInr = preGstInr * (rule.gstPct / 100);
  const unroundedFinalInr = preGstInr + gstAmountInr;

  return {
    spotUsdPerOz,
    usdInr,
    weightGrams,
    rawInr: round2(rawInr),
    afterDutyInr: round2(afterDutyInr),
    afterLocalBasisInr: round2(afterLocalBasisInr),
    afterPurityInr: round2(afterPurityInr),
    preGstInr: round2(preGstInr),
    gstAmountInr: round2(gstAmountInr),
    unroundedFinalInr: round2(unroundedFinalInr),
    finalInr: Math.round(unroundedFinalInr),
  };
}

function deriveOptionalLevel(
  spotLevel: number | undefined,
  usdInr: number,
  weightGrams: number,
  rule: MetalRuleConfig
): number | null {
  if (typeof spotLevel !== 'number' || !Number.isFinite(spotLevel) || spotLevel <= 0) {
    return null;
  }
  return computeMetalPrice(spotLevel, usdInr, weightGrams, rule).finalInr;
}

/**
 * Computes final Jodhpur rates for the 3 core Naveen Jewellers products:
 * - Gold 24K 995 (10g)
 * - Gold 22K (10g, derived as configurable % of Gold 24K 995)
 * - Silver 999 Bank Peti (1kg)
 */
export function calculateRates(
  snapshot: MarketSnapshot,
  config: PriceEngineConfig
): PriceEngineOutput {
  const { gold, silver, usdInr } = snapshot;

  // 1. Gold 24K (995) per 10g
  const goldSellBreakdown = computeMetalPrice(gold.ask, usdInr, 10, config.gold24k995);
  const goldHigh = deriveOptionalLevel(gold.high, usdInr, 10, config.gold24k995);
  const goldLow = deriveOptionalLevel(gold.low, usdInr, 10, config.gold24k995);
  const goldPrevClose = deriveOptionalLevel(gold.prevClose, usdInr, 10, config.gold24k995);
  const goldBuy =
    config.gold24k995.buySpreadInr !== null
      ? Math.round(
          computeMetalPrice(gold.bid, usdInr, 10, config.gold24k995).finalInr -
            config.gold24k995.buySpreadInr
        )
      : null;

  const gold24kItem: ComputedRateItem = {
    id: 'GOLD_24K_995',
    name: 'GOLD 24K (995)',
    subtitle: `Inclusive of ${config.gold24k995.gstPct}% GST`,
    unitLabel: '10g',
    buy: goldBuy,
    sell: goldSellBreakdown.finalInr,
    high: goldHigh,
    low: goldLow,
    tChange: goldPrevClose !== null ? goldSellBreakdown.finalInr - goldPrevClose : null,
    breakdown: goldSellBreakdown,
  };

  // 2. Gold 22K per 10g derived from Gold 24K 995
  const ratio = config.gold22k.ratioOf24k;
  const gold22kUnrounded =
    goldSellBreakdown.unroundedFinalInr * ratio + config.gold22k.marginInr;
  const gold22kFinal = Math.round(gold22kUnrounded);
  const gold22kHigh =
    goldHigh !== null ? Math.round(goldHigh * ratio + config.gold22k.marginInr) : null;
  const gold22kLow =
    goldLow !== null ? Math.round(goldLow * ratio + config.gold22k.marginInr) : null;
  const gold22kPrevClose =
    goldPrevClose !== null
      ? Math.round(goldPrevClose * ratio + config.gold22k.marginInr)
      : null;
  const gold22kBuy =
    config.gold22k.buySpreadInr !== null
      ? Math.round(gold22kFinal - config.gold22k.buySpreadInr)
      : null;

  const gold22kItem: ComputedRateItem = {
    id: 'GOLD_22K',
    name: 'GOLD 22K',
    subtitle: `Inclusive of ${config.gold24k995.gstPct}% GST`,
    unitLabel: '10g',
    buy: gold22kBuy,
    sell: gold22kFinal,
    high: gold22kHigh,
    low: gold22kLow,
    tChange: gold22kPrevClose !== null ? gold22kFinal - gold22kPrevClose : null,
    breakdown: {
      ...goldSellBreakdown,
      unroundedFinalInr: round2(gold22kUnrounded),
      finalInr: gold22kFinal,
    },
  };

  // 3. Silver 999 Bank Peti per 1kg (1000g)
  const silverSellBreakdown = computeMetalPrice(
    silver.ask,
    usdInr,
    1000,
    config.silver999Peti
  );
  const silverHigh = deriveOptionalLevel(silver.high, usdInr, 1000, config.silver999Peti);
  const silverLow = deriveOptionalLevel(silver.low, usdInr, 1000, config.silver999Peti);
  const silverPrevClose = deriveOptionalLevel(
    silver.prevClose,
    usdInr,
    1000,
    config.silver999Peti
  );
  const silverBuy =
    config.silver999Peti.buySpreadInr !== null
      ? Math.round(
          computeMetalPrice(silver.bid, usdInr, 1000, config.silver999Peti).finalInr -
            config.silver999Peti.buySpreadInr
        )
      : null;

  const silverItem: ComputedRateItem = {
    id: 'SILVER_999_PETI',
    name: 'SILVER 999 BANK PETI',
    subtitle: `Inclusive of ${config.silver999Peti.gstPct}% GST`,
    unitLabel: '1kg',
    buy: silverBuy,
    sell: silverSellBreakdown.finalInr,
    high: silverHigh,
    low: silverLow,
    tChange: silverPrevClose !== null ? silverSellBreakdown.finalInr - silverPrevClose : null,
    breakdown: silverSellBreakdown,
  };

  return {
    items: [gold24kItem, gold22kItem, silverItem],
    spot: {
      goldUsdBid: gold.bid,
      goldUsdAsk: gold.ask,
      silverUsdBid: silver.bid,
      silverUsdAsk: silver.ask,
      usdInr,
    },
    computedAt: new Date().toISOString(),
  };
}

/**
 * Calibration helper: Given a real benchmark rate from Himanshu Bullion (e.g. 129195)
 * and the current PriceEngine breakdown, calculates:
 * - preGstShopMarginDeltaInr: exact INR to add to `shopMarginInr` so finalInr equals benchmark
 * - impliedLocalBasisPct: exact `localBasisPct` (with shopMarginInr=0) that yields benchmark
 */
export function calibrateAgainstBenchmark(
  targetBenchmarkInr: number,
  spotUsdPerOz: number,
  usdInr: number,
  weightGrams: number,
  rule: MetalRuleConfig
): {
  currentFinalInr: number;
  differenceInr: number;
  recommendedShopMarginInr: number;
  impliedLocalBasisPct: number;
} {
  const current = computeMetalPrice(spotUsdPerOz, usdInr, weightGrams, rule);
  const gstMultiplier = 1 + rule.gstPct / 100;
  const targetPreGst = targetBenchmarkInr / gstMultiplier;
  const marginDelta = targetPreGst - current.preGstInr;

  const baseAfterDutyAndPurity = current.afterDutyInr * rule.purityFactor;
  const targetAfterPurity = targetPreGst - rule.shopMarginInr;
  const impliedLocalBasisPct =
    baseAfterDutyAndPurity > 0
      ? (targetAfterPurity / baseAfterDutyAndPurity - 1) * 100
      : 0;

  return {
    currentFinalInr: current.finalInr,
    differenceInr: targetBenchmarkInr - current.finalInr,
    recommendedShopMarginInr: Math.round(rule.shopMarginInr + marginDelta),
    impliedLocalBasisPct: Number(impliedLocalBasisPct.toFixed(4)),
  };
}

export function getDefaultConfigFromEnv(env: NodeJS.ProcessEnv = process.env): PriceEngineConfig {
  const num = (key: string, fallback: number): number => {
    const raw = env[key];
    if (raw === undefined || raw.trim() === '') return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const importDutyPct = num('IMPORT_DUTY_PCT', 15);
  const gstPct = num('GST_PCT', 3);

  return {
    gold24k995: {
      importDutyPct,
      localBasisPct: num('GOLD_LOCAL_BASIS_PCT', 0.55),
      purityFactor: num('GOLD_PURITY_FACTOR', 0.995),
      shopMarginInr: num('GOLD_SHOP_MARGIN_INR', 0),
      gstPct,
      buySpreadInr: null,
    },
    gold22k: {
      ratioOf24k: num('GOLD_22K_RATIO', 0.925),
      marginInr: num('GOLD_22K_MARGIN_INR', 0),
      buySpreadInr: null,
    },
    silver999Peti: {
      importDutyPct,
      localBasisPct: num('SILVER_LOCAL_BASIS_PCT', 1.65),
      purityFactor: num('SILVER_PURITY_FACTOR', 0.999),
      shopMarginInr: num('SILVER_SHOP_MARGIN_INR', 0),
      gstPct,
      buySpreadInr: null,
    },
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
