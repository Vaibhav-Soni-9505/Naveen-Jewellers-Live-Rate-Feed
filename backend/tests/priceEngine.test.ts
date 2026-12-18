import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  TROY_OUNCE_IN_GRAMS,
  calculateRates,
  calibrateAgainstBenchmark,
  computeMetalPrice,
  spotUsdToRawInr,
} from '../src/priceEngine/priceEngine.js';
import {
  HIMANSHU_OBSERVED_BENCHMARKS,
  HIMANSHU_OBSERVED_SNAPSHOT,
} from '../src/priceEngine/providers/mockProvider.js';
import type { PriceEngineConfig } from '../src/priceEngine/types.js';

const baseConfig: PriceEngineConfig = {
  gold24k995: {
    importDutyPct: 15,
    localBasisPct: 0.55,
    purityFactor: 0.995,
    shopMarginInr: 0,
    gstPct: 3,
    buySpreadInr: null,
  },
  gold22k: {
    ratioOf24k: 0.925,
    marginInr: 0,
    buySpreadInr: null,
  },
  silver999Peti: {
    importDutyPct: 15,
    localBasisPct: 1.65,
    purityFactor: 0.999,
    shopMarginInr: 0,
    gstPct: 3,
    buySpreadInr: null,
  },
};

describe('Price Engine', () => {
  it('converts USD/oz to raw INR accurately using troy ounce constant', () => {
    const raw10g = spotUsdToRawInr(3679.87, 92.3, 10);
    const expected = (3679.87 / TROY_OUNCE_IN_GRAMS) * 10 * 92.3;
    assert.ok(Math.abs(raw10g - expected) < 1e-6);
  });

  it('rejects non-positive market inputs', () => {
    assert.throws(() => spotUsdToRawInr(0, 92.3, 10));
    assert.throws(() => spotUsdToRawInr(3600, -1, 10));
  });

  it('applies import duty, purity factor, shop margin, and 3% GST in order', () => {
    const breakdown = computeMetalPrice(3000, 90, 10, {
      importDutyPct: 15,
      localBasisPct: 0,
      purityFactor: 0.995,
      shopMarginInr: 500,
      gstPct: 3,
      buySpreadInr: null,
    });
    const raw = (3000 / TROY_OUNCE_IN_GRAMS) * 10 * 90;
    const expectedPreGst = raw * 1.15 * 0.995 + 500;
    const expectedFinal = Math.round(expectedPreGst * 1.03);
    assert.equal(breakdown.finalInr, expectedFinal);
  });

  it('returns only the 3 requested products (Gold 24K 995, Gold 22K, Silver 999 Peti)', () => {
    const output = calculateRates(HIMANSHU_OBSERVED_SNAPSHOT, baseConfig);
    assert.deepEqual(
      output.items.map((item) => item.id),
      ['GOLD_24K_995', 'GOLD_22K', 'SILVER_999_PETI']
    );
    assert.deepEqual(
      output.items.map((item) => item.subtitle),
      ['Inclusive of 3% GST', 'Inclusive of 3% GST', 'Inclusive of 3% GST']
    );

    const gold24 = output.items[0];
    const gold22 = output.items[1];
    assert.equal(
      gold22.sell,
      Math.round(gold24.breakdown.unroundedFinalInr * baseConfig.gold22k.ratioOf24k)
    );
  });

  it('calibrates cleanly to exact Himanshu Bullion benchmark rupees', () => {
    const goldCal = calibrateAgainstBenchmark(
      HIMANSHU_OBSERVED_BENCHMARKS.gold995JdrSell,
      HIMANSHU_OBSERVED_SNAPSHOT.gold.ask,
      HIMANSHU_OBSERVED_SNAPSHOT.usdInr,
      10,
      baseConfig.gold24k995
    );

    const calibratedGold = computeMetalPrice(
      HIMANSHU_OBSERVED_SNAPSHOT.gold.ask,
      HIMANSHU_OBSERVED_SNAPSHOT.usdInr,
      10,
      {
        ...baseConfig.gold24k995,
        shopMarginInr: goldCal.recommendedShopMarginInr,
      }
    );
    assert.ok(
      Math.abs(calibratedGold.finalInr - HIMANSHU_OBSERVED_BENCHMARKS.gold995JdrSell) <= 1
    );

    const silverCal = calibrateAgainstBenchmark(
      HIMANSHU_OBSERVED_BENCHMARKS.silver999PetiSell,
      HIMANSHU_OBSERVED_SNAPSHOT.silver.ask,
      HIMANSHU_OBSERVED_SNAPSHOT.usdInr,
      1000,
      baseConfig.silver999Peti
    );

    const calibratedSilver = computeMetalPrice(
      HIMANSHU_OBSERVED_SNAPSHOT.silver.ask,
      HIMANSHU_OBSERVED_SNAPSHOT.usdInr,
      1000,
      {
        ...baseConfig.silver999Peti,
        shopMarginInr: silverCal.recommendedShopMarginInr,
      }
    );
    assert.ok(
      Math.abs(calibratedSilver.finalInr - HIMANSHU_OBSERVED_BENCHMARKS.silver999PetiSell) <= 1
    );

    // Preserves non-zero shopMarginInr when solving impliedLocalBasisPct
    const ruleWithMargin = { ...baseConfig.gold24k995, shopMarginInr: 450 };
    const goldWithMarginCal = calibrateAgainstBenchmark(
      HIMANSHU_OBSERVED_BENCHMARKS.gold995JdrSell,
      HIMANSHU_OBSERVED_SNAPSHOT.gold.ask,
      HIMANSHU_OBSERVED_SNAPSHOT.usdInr,
      10,
      ruleWithMargin
    );
    const recomputedWithMargin = computeMetalPrice(
      HIMANSHU_OBSERVED_SNAPSHOT.gold.ask,
      HIMANSHU_OBSERVED_SNAPSHOT.usdInr,
      10,
      {
        ...ruleWithMargin,
        localBasisPct: goldWithMarginCal.impliedLocalBasisPct,
      }
    );
    assert.ok(
      Math.abs(recomputedWithMargin.finalInr - HIMANSHU_OBSERVED_BENCHMARKS.gold995JdrSell) <= 1
    );
  });
});
