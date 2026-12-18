export type RateItemId = 'GOLD_24K_995' | 'GOLD_22K' | 'SILVER_999_PETI';
export type TickDirection = 'up' | 'down' | 'same';

export interface RateHistoryPoint {
  price: number;
  timestamp: string;
}

export interface LiveRateItem {
  id: RateItemId;
  name: string;
  subtitle: string;
  unitLabel: '10g' | '1kg';
  sell: number;
  high: number;
  low: number;
  tChange: number;
  direction: TickDirection;
  isChanging?: boolean;
  history?: RateHistoryPoint[];
}

export interface FeedHealth {
  status: 'live' | 'stale';
  isStale: boolean;
  isWeekendOffHours: boolean;
  isMarketClosed?: boolean;
  marketStatus?: 'open' | 'daily_break' | 'weekend_closed';
  pollIntervalMs: number;
  lastLiveAt: string;
  ageSeconds: number;
  reason?: string;
}

export interface LiveRatesPayload {
  items: LiveRateItem[];
  spot: {
    goldUsd: number;
    silverUsd: number;
    usdInr: number;
  };
  isRateFrozen: boolean;
  noticeBanner: string;
  shopStatus: {
    dateIst: string;
    timeIstFormatted: string;
    isOpen: boolean;
    hoursDisplay: string;
  };
  feedHealth?: FeedHealth;
  provider: string;
  updatedAt: string;
}

export interface ShopDetails {
  brandName: string;
  hindiName: string;
  category: string;
  address: string;
  plusCode: string;
  city: string;
  state: string;
  phoneDisplay: string;
  phoneE164: string;
  whatsappUrl: string;
  googleMapsUrl: string;
  rating: number;
  reviewCount: number;
  hours: {
    daysLabel: string;
    displayHours: string;
  };
  noticeBanner: string;
  status: {
    dateIst: string;
    timeIstFormatted: string;
    isOpen: boolean;
  };
}

export interface AdminSettings {
  importDutyPct: number;
  gstPct: number;
  goldLocalBasisPct: number;
  goldPurityFactor: number;
  goldShopMarginInr: number;
  gold22kRatio: number;
  gold22kMarginInr: number;
  silverLocalBasisPct: number;
  silverPurityFactor: number;
  silverShopMarginInr: number;
  isRateFrozen: boolean;
  frozenGold24kInr: number | null;
  frozenGold22kInr: number | null;
  frozenSilver999Inr: number | null;
  noticeBanner: string;
  updatedAt: string;
}

export interface AuditLogItem {
  id: string;
  adminEmail: string;
  reason: string;
  createdAt: string;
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

export interface AdminBreakdowns {
  gold24k: PriceCalculationBreakdown;
  gold22k: {
    derivedFrom24kUnrounded: number;
    ratioOf24k: number;
    marginInr: number;
    unroundedFinalInr: number;
    finalInr: number;
  };
  silver999: PriceCalculationBreakdown;
}

export interface NewQuoteResult {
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

export interface OldValuationResult {
  grossWeightGrams: number;
  purityPct: number;
  deductionPct: number;
  effectivePureGrams: number;
  exGstFineRatePerGram: number;
  estimatedValueInr: number;
}
