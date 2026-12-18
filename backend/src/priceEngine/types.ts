export type MetalCode = 'XAU' | 'XAG';

export type RateItemId = 'GOLD_24K_995' | 'GOLD_22K' | 'SILVER_999_PETI';

export interface SpotQuote {
  metal: MetalCode;
  bid: number;
  ask: number;
  price: number;
  high?: number;
  low?: number;
  prevClose?: number;
  timestamp: number; // Unix seconds
  source: string;
}

export interface MarketSnapshot {
  gold: SpotQuote;
  silver: SpotQuote;
  usdInr: number;
  fxSource: string;
  fetchedAt: string; // ISO timestamp
  isStale?: boolean;
  staleReason?: string;
}

export interface MetalRuleConfig {
  /** Base import/customs duty percentage (e.g. 15 for 15%). */
  importDutyPct: number;
  /** Additional local Jodhpur / MCX basis percentage (e.g. 0 or 2.5). */
  localBasisPct: number;
  /** Purity multiplier applied to fine spot (e.g. 0.995 for Gold 995, 0.999 for Silver 999). */
  purityFactor: number;
  /** Fixed shop margin / adjustment in INR added per display unit before GST. */
  shopMarginInr: number;
  /** GST percentage (e.g. 3 for 3%). */
  gstPct: number;
  /** Optional buyback spread in INR below sell rate; null hides buy quote. */
  buySpreadInr: number | null;
}

export interface PriceEngineConfig {
  gold24k995: MetalRuleConfig;
  gold22k: {
    /** Multiplier relative to Gold 24K 995 final rate (e.g. 0.9995 = 99.95%, 0.916 = 91.6%). */
    ratioOf24k: number;
    /** Optional fixed INR adjustment per 10g on top of the ratio. */
    marginInr: number;
    /** Optional buyback spread in INR below sell rate; null hides buy quote. */
    buySpreadInr: number | null;
  };
  silver999Peti: MetalRuleConfig;
}

export interface PriceCalculationBreakdown {
  spotUsdPerOz: number;
  usdInr: number;
  weightGrams: number;
  rawInr: number;
  afterDutyInr: number;
  afterLocalBasisInr: number;
  afterPurityInr: number;
  preGstInr: number;
  gstAmountInr: number;
  unroundedFinalInr: number;
  finalInr: number;
}

export interface ComputedRateItem {
  id: RateItemId;
  name: string;
  subtitle: string;
  unitLabel: '10g' | '1kg';
  buy: number | null;
  sell: number;
  high: number | null;
  low: number | null;
  tChange: number | null;
  breakdown: PriceCalculationBreakdown;
}

export interface PriceEngineOutput {
  items: ComputedRateItem[];
  spot: {
    goldUsdBid: number;
    goldUsdAsk: number;
    silverUsdBid: number;
    silverUsdAsk: number;
    usdInr: number;
  };
  computedAt: string;
}
