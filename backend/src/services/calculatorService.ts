export const GRAMS_PER_TOLA = 11.6638038;

export interface NewJewelleryQuoteInput {
  /** Live GST-inclusive rate per display unit (per 10g for gold, per 1kg for silver). */
  liveRatePerUnitInr: number;
  unitGrams: 10 | 1000;
  weightValue: number;
  weightUnit: 'gram' | 'tola';
  makingChargeType: 'percent' | 'per_gram' | 'flat';
  makingChargeValue: number;
  stoneChargesInr?: number;
  gstPct: number;
}

export interface NewJewelleryQuoteResult {
  weightGrams: number;
  liveRatePerGramInclGst: number;
  exGstRatePerGram: number;
  metalValueExGst: number;
  makingChargesExGst: number;
  stoneChargesExGst: number;
  taxableSubtotal: number;
  gstAmount: number;
  finalPayableInr: number;
}

export interface OldJewelleryValuationInput {
  /** Live GST-inclusive 24K Gold (per 10g) or Silver 999 (per 1kg) rate. */
  liveBaseRateInr: number;
  unitGrams: 10 | 1000;
  weightGrams: number;
  purityPct: number;
  deductionPct: number;
  gstPct: number;
}

export interface OldJewelleryValuationResult {
  grossWeightGrams: number;
  purityPct: number;
  deductionPct: number;
  effectivePureGrams: number;
  exGstFineRatePerGram: number;
  estimatedValueInr: number;
}

function toGrams(value: number, unit: 'gram' | 'tola'): number {
  return unit === 'tola' ? value * GRAMS_PER_TOLA : value;
}

/**
 * Calculates itemized new-jewellery price without double-charging GST
 * (strips GST from live rate first, adds making & stone charges, then applies GST once).
 */
export function calculateNewJewelleryQuote(
  input: NewJewelleryQuoteInput
): NewJewelleryQuoteResult {
  const weightGrams = toGrams(input.weightValue, input.weightUnit);
  const liveRatePerGramInclGst = input.liveRatePerUnitInr / input.unitGrams;
  const exGstRatePerGram = liveRatePerGramInclGst / (1 + input.gstPct / 100);

  const metalValueExGst = weightGrams * exGstRatePerGram;

  let makingChargesExGst = 0;
  if (input.makingChargeType === 'percent') {
    makingChargesExGst = metalValueExGst * (input.makingChargeValue / 100);
  } else if (input.makingChargeType === 'per_gram') {
    makingChargesExGst = weightGrams * input.makingChargeValue;
  } else {
    makingChargesExGst = input.makingChargeValue;
  }

  const stoneChargesExGst = input.stoneChargesInr ?? 0;
  const taxableSubtotal = metalValueExGst + makingChargesExGst + stoneChargesExGst;
  const gstAmount = taxableSubtotal * (input.gstPct / 100);

  return {
    weightGrams: round2(weightGrams),
    liveRatePerGramInclGst: round2(liveRatePerGramInclGst),
    exGstRatePerGram: round2(exGstRatePerGram),
    metalValueExGst: Math.round(metalValueExGst),
    makingChargesExGst: Math.round(makingChargesExGst),
    stoneChargesExGst: Math.round(stoneChargesExGst),
    taxableSubtotal: Math.round(taxableSubtotal),
    gstAmount: Math.round(gstAmount),
    finalPayableInr: Math.round(taxableSubtotal + gstAmount),
  };
}

/**
 * Estimates exchange / buyback value of old gold or silver jewellery
 * based on pure weight after purity and melting/wastage deduction against ex-GST live bullion rate.
 */
export function calculateOldJewelleryValuation(
  input: OldJewelleryValuationInput
): OldJewelleryValuationResult {
  const exGstFineRatePerGram =
    input.liveBaseRateInr / input.unitGrams / (1 + input.gstPct / 100);
  const netPurityFraction = Math.max(0, (input.purityPct - input.deductionPct) / 100);
  const effectivePureGrams = input.weightGrams * netPurityFraction;

  return {
    grossWeightGrams: round2(input.weightGrams),
    purityPct: round2(input.purityPct),
    deductionPct: round2(input.deductionPct),
    effectivePureGrams: round3(effectivePureGrams),
    exGstFineRatePerGram: round2(exGstFineRatePerGram),
    estimatedValueInr: Math.round(effectivePureGrams * exGstFineRatePerGram),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
