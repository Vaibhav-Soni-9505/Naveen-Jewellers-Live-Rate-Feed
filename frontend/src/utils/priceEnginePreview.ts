import type {
  AdminBreakdowns,
  AdminSettings,
  PriceCalculationBreakdown,
} from '../types.ts';

export const TROY_OUNCE_IN_GRAMS = 31.1034768;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeMetalPreview(
  spotUsdPerOz: number,
  usdInr: number,
  weightGrams: number,
  rule: {
    importDutyPct: number;
    localBasisPct: number;
    purityFactor: number;
    shopMarginInr: number;
    gstPct: number;
  }
): PriceCalculationBreakdown {
  const safeSpot = spotUsdPerOz > 0 ? spotUsdPerOz : 0;
  const safeFx = usdInr > 0 ? usdInr : 0;
  const rawInr =
    safeSpot > 0 && safeFx > 0 ? (safeSpot / TROY_OUNCE_IN_GRAMS) * weightGrams * safeFx : 0;
  const afterDutyInr = rawInr * (1 + rule.importDutyPct / 100);
  const afterLocalBasisInr = afterDutyInr * (1 + rule.localBasisPct / 100);
  const afterPurityInr = afterLocalBasisInr * rule.purityFactor;
  const preGstInr = afterPurityInr + rule.shopMarginInr;
  const gstAmountInr = preGstInr * (rule.gstPct / 100);
  const unroundedFinalInr = preGstInr + gstAmountInr;

  return {
    spotUsdPerOz: safeSpot,
    usdInr: safeFx,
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

export function computeAdminBreakdownsPreview(
  spot: { goldUsd: number; silverUsd: number; usdInr: number },
  settings: AdminSettings
): AdminBreakdowns {
  const gold24kCalc = computeMetalPreview(spot.goldUsd, spot.usdInr, 10, {
    importDutyPct: settings.importDutyPct,
    localBasisPct: settings.goldLocalBasisPct,
    purityFactor: settings.goldPurityFactor,
    shopMarginInr: settings.goldShopMarginInr,
    gstPct: settings.gstPct,
  });

  const gold24kFinal =
    settings.isRateFrozen &&
    typeof settings.frozenGold24kInr === 'number' &&
    settings.frozenGold24kInr > 0
      ? Math.round(settings.frozenGold24kInr)
      : gold24kCalc.finalInr;

  const gold24k: PriceCalculationBreakdown = {
    ...gold24kCalc,
    finalInr: gold24kFinal,
  };

  const gold22kUnrounded =
    gold24kCalc.unroundedFinalInr * settings.gold22kRatio + settings.gold22kMarginInr;
  const gold22kComputedFinal = Math.round(gold22kUnrounded);
  const gold22kFinal =
    settings.isRateFrozen &&
    typeof settings.frozenGold22kInr === 'number' &&
    settings.frozenGold22kInr > 0
      ? Math.round(settings.frozenGold22kInr)
      : gold22kComputedFinal;

  const silverCalc = computeMetalPreview(spot.silverUsd, spot.usdInr, 1000, {
    importDutyPct: settings.importDutyPct,
    localBasisPct: settings.silverLocalBasisPct,
    purityFactor: settings.silverPurityFactor,
    shopMarginInr: settings.silverShopMarginInr,
    gstPct: settings.gstPct,
  });

  const silverFinal =
    settings.isRateFrozen &&
    typeof settings.frozenSilver999Inr === 'number' &&
    settings.frozenSilver999Inr > 0
      ? Math.round(settings.frozenSilver999Inr)
      : silverCalc.finalInr;

  return {
    gold24k,
    gold22k: {
      derivedFrom24kUnrounded: gold24kCalc.unroundedFinalInr,
      ratioOf24k: settings.gold22kRatio,
      marginInr: settings.gold22kMarginInr,
      unroundedFinalInr: round2(gold22kUnrounded),
      finalInr: gold22kFinal,
    },
    silver999: {
      ...silverCalc,
      finalInr: silverFinal,
    },
  };
}
