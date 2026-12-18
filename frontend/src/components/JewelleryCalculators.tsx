import { Calculator, RefreshCw, Send } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  LiveRatesPayload,
  NewQuoteResult,
  OldValuationResult,
  RateItemId,
  ShopDetails,
} from '../types.ts';
import { LuxurySelect } from './LuxurySelect.tsx';
import { MetalTitle } from './MetalTitle.tsx';

interface JewelleryCalculatorsProps {
  rates: LiveRatesPayload | null;
  shop: ShopDetails | null;
  selectedMetal: RateItemId;
  onChangeSelectedMetal: (id: RateItemId) => void;
}

const GRAMS_PER_TOLA = 11.6638038;

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function JewelleryCalculators({
  rates,
  shop,
  selectedMetal,
  onChangeSelectedMetal,
}: JewelleryCalculatorsProps) {
  const [activeTab, setActiveTab] = useState<'new' | 'old'>('new');

  // New jewellery state
  const [weightValue, setWeightValue] = useState('10');
  const [weightUnit, setWeightUnit] = useState<'gram' | 'tola'>('gram');
  const [makingType, setMakingType] = useState<'percent' | 'per_gram' | 'flat'>('percent');
  const [makingValue, setMakingValue] = useState('10');
  const [stoneCharges, setStoneCharges] = useState('0');
  const [newQuote, setNewQuote] = useState<NewQuoteResult | null>(null);

  // Old jewellery state
  const [oldMetal, setOldMetal] = useState<'GOLD' | 'SILVER'>('GOLD');
  const [oldWeight, setOldWeight] = useState('10');
  const [purityPreset, setPurityPreset] = useState('91.6');
  const [customPurity, setCustomPurity] = useState('91.6');
  const [deductionPct, setDeductionPct] = useState('2');
  const [oldValuation, setOldValuation] = useState<OldValuationResult | null>(null);

  const effectivePurity = purityPreset === 'custom' ? customPurity : purityPreset;

  useEffect(() => {
    if (!rates) return;
    const item = rates.items.find((i) => i.id === selectedMetal);
    if (!item) return;

    const w = Number(weightValue);
    const mc = Number(makingValue);
    const stone = Number(stoneCharges) || 0;
    if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(mc) || mc < 0) {
      setNewQuote(null);
      return;
    }

    const unitGrams = item.unitLabel === '1kg' ? 1000 : 10;
    const gstPct = 3;
    const weightGrams = weightUnit === 'tola' ? w * GRAMS_PER_TOLA : w;
    const liveRatePerGramInclGst = item.sell / unitGrams;
    const exGstRatePerGram = liveRatePerGramInclGst / (1 + gstPct / 100);
    const metalValueExGst = weightGrams * exGstRatePerGram;

    let makingChargesExGst = 0;
    if (makingType === 'percent') makingChargesExGst = metalValueExGst * (mc / 100);
    else if (makingType === 'per_gram') makingChargesExGst = weightGrams * mc;
    else makingChargesExGst = mc;

    const taxableSubtotal = metalValueExGst + makingChargesExGst + stone;
    const gstAmount = taxableSubtotal * (gstPct / 100);

    setNewQuote({
      weightGrams: Math.round(weightGrams * 100) / 100,
      liveRatePerGramInclGst: Math.round(liveRatePerGramInclGst * 100) / 100,
      exGstRatePerGram: Math.round(exGstRatePerGram * 100) / 100,
      metalValueExGst: Math.round(metalValueExGst),
      makingChargesExGst: Math.round(makingChargesExGst),
      stoneChargesExGst: Math.round(stone),
      taxableSubtotal: Math.round(taxableSubtotal),
      gstAmount: Math.round(gstAmount),
      finalPayableInr: Math.round(taxableSubtotal + gstAmount),
    });
  }, [rates, selectedMetal, weightValue, weightUnit, makingType, makingValue, stoneCharges]);

  useEffect(() => {
    if (!rates) return;
    const baseId = oldMetal === 'GOLD' ? 'GOLD_24K_995' : 'SILVER_999_PETI';
    const baseItem = rates.items.find((i) => i.id === baseId);
    if (!baseItem) return;

    const w = Number(oldWeight);
    const pur = Number(effectivePurity);
    const ded = Number(deductionPct) || 0;
    if (!Number.isFinite(w) || w <= 0 || !Number.isFinite(pur) || pur <= 0) {
      setOldValuation(null);
      return;
    }

    const unitGrams = baseItem.unitLabel === '1kg' ? 1000 : 10;
    const exGstFineRatePerGram = baseItem.sell / unitGrams / 1.03;
    const netFraction = Math.max(0, (pur - ded) / 100);
    const effectivePureGrams = w * netFraction;

    setOldValuation({
      grossWeightGrams: Math.round(w * 100) / 100,
      purityPct: Math.round(pur * 100) / 100,
      deductionPct: Math.round(ded * 100) / 100,
      effectivePureGrams: Math.round(effectivePureGrams * 1000) / 1000,
      exGstFineRatePerGram: Math.round(exGstFineRatePerGram * 100) / 100,
      estimatedValueInr: Math.round(effectivePureGrams * exGstFineRatePerGram),
    });
  }, [rates, oldMetal, oldWeight, effectivePurity, deductionPct]);

  const selectedNewItem = rates?.items.find((i) => i.id === selectedMetal);

  const buildQuoteWhatsappLink = () => {
    if (!newQuote || !selectedNewItem) return shop?.whatsappUrl ?? 'https://wa.me/919079105840';
    const lines = [
      `Namaste Naveen Jewellers,`,
      `I checked an estimate on your live rate portal:`,
      `• Metal: ${selectedNewItem.name} (${formatInr(selectedNewItem.sell)}/${selectedNewItem.unitLabel})`,
      `• Weight: ${newQuote.weightGrams}g`,
      `• Metal Value (ex-GST): ${formatInr(newQuote.metalValueExGst)}`,
      `• Making Charges: ${formatInr(newQuote.makingChargesExGst)}`,
      `• 3% GST: ${formatInr(newQuote.gstAmount)}`,
      `• Estimated Total: ${formatInr(newQuote.finalPayableInr)}`,
    ];
    const phone = shop?.phoneE164 ?? '919079105840';
    return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const inputClass =
    'mt-1.5 min-h-[46px] w-full min-w-0 rounded-xl border border-[var(--border-gold)]/45 bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm font-medium text-[var(--text-primary)] outline-none transition-colors hover:border-[var(--gold-bright)] focus:border-[var(--gold-bright)] focus:ring-1 focus:ring-[var(--gold-bright)]/40';

  return (
    <section
      id="calculators"
      className="scroll-mt-24 flex min-h-[calc(100svh-76px)] items-center border-b border-[var(--border-subtle)] bg-[var(--bg-page)] py-10 sm:min-h-[calc(100svh-86px)] sm:py-14"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-widest text-[var(--gold-bright)] uppercase">
              Interactive Customer Tools
            </p>
            <h2 className="mt-1.5 font-serif-royal text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
              Jewellery price &amp; exchange calculators.
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
              Synced automatically with our live SSE feed, with zero double-charging on 3% GST.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Calculator mode"
            className="grid w-full grid-cols-2 rounded-full border border-[var(--border-gold)] bg-[var(--bg-surface)] p-1 sm:inline-flex sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              id="tab-new-jewellery"
              aria-selected={activeTab === 'new'}
              aria-controls="panel-new-jewellery"
              onClick={() => setActiveTab('new')}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-all sm:gap-2 sm:px-4"
              style={
                activeTab === 'new'
                  ? {
                      background: 'var(--btn-pill-gradient)',
                      color: 'var(--btn-primary-text)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <Calculator className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">New Jewellery</span>
            </button>
            <button
              type="button"
              role="tab"
              id="tab-old-jewellery"
              aria-selected={activeTab === 'old'}
              aria-controls="panel-old-jewellery"
              onClick={() => setActiveTab('old')}
              className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-all sm:gap-2 sm:px-4"
              style={
                activeTab === 'old'
                  ? {
                      background: 'var(--btn-pill-gradient)',
                      color: 'var(--btn-primary-text)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Old Valuation</span>
            </button>
          </div>
        </div>

        {/* Panel 1: New Jewellery Price Calculator */}
        {activeTab === 'new' && (
          <div
            role="tabpanel"
            id="panel-new-jewellery"
            aria-labelledby="tab-new-jewellery"
            className="mt-8 grid gap-6 lg:grid-cols-12"
          >
            <form
              onSubmit={(e) => e.preventDefault()}
              className="min-w-0 space-y-5 rounded-2xl border border-[var(--border-gold)]/55 bg-[var(--bg-surface)] p-5 sm:p-6 lg:col-span-7"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="min-w-0">
                <label
                  htmlFor="new-metal-select"
                  className="block text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                >
                  Select Metal &amp; Purity
                </label>
                <LuxurySelect
                  id="new-metal-select"
                  value={selectedMetal}
                  onChange={(val) => onChangeSelectedMetal(val as RateItemId)}
                  options={[
                    { value: 'GOLD_22K', label: 'GOLD 22K (Per 10g)' },
                    { value: 'GOLD_24K_995', label: 'GOLD 24K 995 (Per 10g)' },
                    { value: 'SILVER_999_PETI', label: 'SILVER 999 BANK PETI (Per 1kg)' },
                  ]}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label
                    htmlFor="new-weight-input"
                    className="block text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                  >
                    Jewellery Weight
                  </label>
                  <div className="relative">
                    <input
                      id="new-weight-input"
                      type="number"
                      min="0.01"
                      step="0.01"
                      inputMode="decimal"
                      value={weightValue}
                      onChange={(e) => setWeightValue(e.target.value)}
                      className={`${inputClass} tabular-nums pr-12`}
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 pt-1.5 text-xs font-semibold text-[var(--gold-bright)]">
                      {weightUnit === 'tola' ? 'tola' : 'g'}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                    {[
                      ['Ring 5g', '5'],
                      ['Chain 12g', '12'],
                      ['Bangles 25g', '25'],
                      ['Set 50g', '50'],
                    ].map(([label, val]) => {
                      const activePreset = weightUnit === 'gram' && weightValue === val;
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => {
                            setWeightUnit('gram');
                            setWeightValue(val);
                          }}
                          className={`inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-full border px-3.5 text-xs font-semibold transition-all sm:min-h-[34px] ${
                            activePreset
                              ? 'border-[var(--border-gold)] shadow-xs'
                              : 'border-[var(--border-gold)]/35 bg-[var(--bg-inset)] text-[var(--text-secondary)] hover:border-[var(--gold-bright)] hover:text-[var(--gold-bright)]'
                          }`}
                          style={
                            activePreset
                              ? {
                                  background: 'var(--btn-pill-gradient)',
                                  color: 'var(--btn-primary-text)',
                                }
                              : undefined
                          }
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="new-weight-unit"
                    className="block text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                  >
                    Weight Unit
                  </label>
                  <LuxurySelect
                    id="new-weight-unit"
                    value={weightUnit}
                    onChange={(val) => setWeightUnit(val as 'gram' | 'tola')}
                    options={[
                      { value: 'gram', label: 'Grams (g)' },
                      { value: 'tola', label: 'Tola (11.6638 g)' },
                    ]}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label
                    htmlFor="making-type-select"
                    className="block text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                  >
                    Making Charges Type
                  </label>
                  <LuxurySelect
                    id="making-type-select"
                    value={makingType}
                    onChange={(val) =>
                      setMakingType(val as 'percent' | 'per_gram' | 'flat')
                    }
                    options={[
                      { value: 'percent', label: 'Percentage (% of Metal)' },
                      { value: 'per_gram', label: 'Per Gram (₹ / g)' },
                      { value: 'flat', label: 'Flat Amount (₹)' },
                    ]}
                  />
                </div>
                <div className="min-w-0">
                  <label
                    htmlFor="making-value-input"
                    className="block text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                  >
                    {makingType === 'percent'
                      ? 'Making Charge (%)'
                      : makingType === 'per_gram'
                        ? 'Making Charge (₹ / gram)'
                        : 'Making Charge (Flat ₹)'}
                  </label>
                  <div className="relative">
                    <input
                      id="making-value-input"
                      type="number"
                      min="0"
                      step="0.1"
                      inputMode="decimal"
                      value={makingValue}
                      onChange={(e) => setMakingValue(e.target.value)}
                      className={`${inputClass} tabular-nums pr-12`}
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 pt-1.5 text-xs font-semibold text-[var(--gold-bright)]">
                      {makingType === 'percent' ? '%' : makingType === 'per_gram' ? '₹/g' : '₹'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="stone-charges-input"
                  className="block text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                >
                  Stone / Polki / Additional Charges (Optional ₹)
                </label>
                <div className="relative">
                  <input
                    id="stone-charges-input"
                    type="number"
                    min="0"
                    step="10"
                    inputMode="numeric"
                    value={stoneCharges}
                    onChange={(e) => setStoneCharges(e.target.value)}
                    className={`${inputClass} tabular-nums pr-10`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 pt-1.5 text-xs font-semibold text-[var(--gold-bright)]">
                    ₹
                  </span>
                </div>
              </div>
            </form>

            {/* Itemized Receipt */}
            <div
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)] p-6 lg:col-span-5"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div>
                <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-[var(--gold-bright)] uppercase">
                      Live Itemized Quote
                    </p>
                    <h3 className="mt-1 font-serif-royal text-2xl font-bold text-[var(--text-primary)]">
                      {selectedNewItem ? <MetalTitle name={selectedNewItem.name} /> : 'Loading…'}
                    </h3>
                  </div>
                  {selectedNewItem && (
                    <div className="text-right text-xs text-[var(--text-muted)]">
                      <div>Live Rate</div>
                      <div className="tabular-nums font-semibold text-[var(--gold-bright)]">
                        {formatInr(selectedNewItem.sell)} / {selectedNewItem.unitLabel}
                      </div>
                    </div>
                  )}
                </div>

                {newQuote ? (
                  <dl className="tabular-nums mt-5 space-y-3 text-sm">
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <dt>Net Weight</dt>
                      <dd className="font-semibold text-[var(--text-primary)]">
                        {newQuote.weightGrams} g
                      </dd>
                    </div>
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <dt>Metal Value (ex-GST)</dt>
                      <dd className="font-semibold text-[var(--text-primary)]">
                        {formatInr(newQuote.metalValueExGst)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <dt>Making Charges</dt>
                      <dd className="font-semibold text-[var(--text-primary)]">
                        {formatInr(newQuote.makingChargesExGst)}
                      </dd>
                    </div>
                    {newQuote.stoneChargesExGst > 0 && (
                      <div className="flex justify-between text-[var(--text-secondary)]">
                        <dt>Stone / Additional</dt>
                        <dd className="font-semibold text-[var(--text-primary)]">
                          {formatInr(newQuote.stoneChargesExGst)}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <dt>GST (3%)</dt>
                      <dd className="font-semibold text-[var(--text-primary)]">
                        {formatInr(newQuote.gstAmount)}
                      </dd>
                    </div>
                    <div className="mt-4 flex items-baseline justify-between border-t border-[var(--border-subtle)] pt-4">
                      <dt className="font-serif-royal text-xl font-semibold text-[var(--text-primary)]">
                        Estimated Total
                      </dt>
                      <dd className="tabular-nums text-2xl font-bold tracking-tight text-[var(--gold-bright)] sm:text-3xl">
                        {formatInr(newQuote.finalPayableInr)}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-6 text-sm text-[var(--text-muted)]">
                    Enter a valid weight to view the live breakdown.
                  </p>
                )}
              </div>

              <a
                href={buildQuoteWhatsappLink()}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-royal-primary mt-6 inline-flex cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3.5 text-xs font-bold tracking-wider uppercase"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Enquire on WhatsApp
              </a>
            </div>
          </div>
        )}

        {/* Panel 2: Old Jewellery Exchange Valuation */}
        {activeTab === 'old' && (
          <div
            role="tabpanel"
            id="panel-old-jewellery"
            aria-labelledby="tab-old-jewellery"
            className="mt-8 grid gap-6 lg:grid-cols-12"
          >
            <form
              onSubmit={(e) => e.preventDefault()}
              className="min-w-0 space-y-5 rounded-2xl border border-[var(--border-gold)]/55 bg-[var(--bg-surface)] p-5 sm:p-6 lg:col-span-7"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="min-w-0">
                <label
                  htmlFor="old-metal-select"
                  className="block text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                >
                  Old Jewellery Metal
                </label>
                <LuxurySelect
                  id="old-metal-select"
                  value={oldMetal}
                  onChange={(val) => {
                    const m = val as 'GOLD' | 'SILVER';
                    setOldMetal(m);
                    setPurityPreset(m === 'GOLD' ? '91.6' : '80');
                    setCustomPurity(m === 'GOLD' ? '91.6' : '80');
                  }}
                  options={[
                    { value: 'GOLD', label: 'Old Gold Jewellery' },
                    { value: 'SILVER', label: 'Old Silver Articles / Jewellery' },
                  ]}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label
                    htmlFor="old-weight-input"
                    className="block text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                  >
                    Gross Weight (Grams)
                  </label>
                  <div className="relative">
                    <input
                      id="old-weight-input"
                      type="number"
                      min="0.01"
                      step="0.01"
                      inputMode="decimal"
                      value={oldWeight}
                      onChange={(e) => setOldWeight(e.target.value)}
                      className={`${inputClass} tabular-nums pr-10`}
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 pt-1.5 text-xs font-semibold text-[var(--gold-bright)]">
                      g
                    </span>
                  </div>
                </div>

                <div className="min-w-0">
                  <label
                    htmlFor="old-purity-select"
                    className="block text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                  >
                    Purity / Karat
                  </label>
                  <LuxurySelect
                    id="old-purity-select"
                    value={purityPreset}
                    onChange={setPurityPreset}
                    options={
                      oldMetal === 'GOLD'
                        ? [
                            { value: '99.5', label: '24K Fine (99.5%)' },
                            { value: '91.6', label: '22K Hallmark (91.6%)' },
                            { value: '83.3', label: '20K (83.3%)' },
                            { value: '75', label: '18K (75.0%)' },
                            { value: '58.5', label: '14K (58.5%)' },
                            { value: 'custom', label: 'Custom Touch (%)' },
                          ]
                        : [
                            { value: '99.9', label: '999 Fine Silver (99.9%)' },
                            { value: '92.5', label: 'Sterling 925 (92.5%)' },
                            { value: '80', label: 'Traditional Silver (80.0%)' },
                            { value: '70', label: 'Silver Payal / Utensils (70.0%)' },
                            { value: 'custom', label: 'Custom Touch (%)' },
                          ]
                    }
                  />
                </div>
              </div>

              {purityPreset === 'custom' && (
                <div className="min-w-0">
                  <label
                    htmlFor="old-custom-purity"
                    className="block text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                  >
                    Custom Purity Percentage (%)
                  </label>
                  <div className="relative">
                    <input
                      id="old-custom-purity"
                      type="number"
                      min="1"
                      max="100"
                      step="0.1"
                      inputMode="decimal"
                      value={customPurity}
                      onChange={(e) => setCustomPurity(e.target.value)}
                      className={`${inputClass} tabular-nums pr-10`}
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 pt-1.5 text-xs font-semibold text-[var(--gold-bright)]">
                      %
                    </span>
                  </div>
                </div>
              )}

              <div className="min-w-0">
                <label
                  htmlFor="old-deduction-input"
                  className="block text-xs font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                >
                  Melting / Testing Deduction (%)
                </label>
                <div className="relative">
                  <input
                    id="old-deduction-input"
                    type="number"
                    min="0"
                    max="25"
                    step="0.5"
                    inputMode="decimal"
                    value={deductionPct}
                    onChange={(e) => setDeductionPct(e.target.value)}
                    className={`${inputClass} tabular-nums pr-10`}
                  />
                  <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 pt-1.5 text-xs font-semibold text-[var(--gold-bright)]">
                    %
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                  Final buyback purity is verified in person on a karat meter at our Ratanada
                  showroom.
                </p>
              </div>
            </form>

            <div
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)] p-6 lg:col-span-5"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div>
                <p className="text-xs font-semibold tracking-wider text-[var(--gold-bright)] uppercase">
                  Old Jewellery Valuation
                </p>
                <h3 className="mt-1 border-b border-[var(--border-subtle)] pb-4 font-serif-royal text-2xl font-bold text-[var(--text-primary)]">
                  {oldMetal === 'GOLD' ? 'Old Gold Exchange Estimate' : 'Old Silver Exchange Estimate'}
                </h3>

                {oldValuation ? (
                  <dl className="tabular-nums mt-5 space-y-3 text-sm">
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <dt>Gross Weight</dt>
                      <dd className="font-semibold text-[var(--text-primary)]">
                        {oldValuation.grossWeightGrams} g
                      </dd>
                    </div>
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <dt>Declared Purity</dt>
                      <dd className="font-semibold text-[var(--text-primary)]">
                        {oldValuation.purityPct}%
                      </dd>
                    </div>
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <dt>Melting / Testing Deduction</dt>
                      <dd className="font-semibold text-[var(--text-primary)]">
                        -{oldValuation.deductionPct}%
                      </dd>
                    </div>
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <dt>Effective Pure Weight</dt>
                      <dd className="font-semibold text-[var(--text-primary)]">
                        {oldValuation.effectivePureGrams} g
                      </dd>
                    </div>
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <dt>Ex-GST Fine Rate</dt>
                      <dd className="font-semibold text-[var(--text-primary)]">
                        {formatInr(Math.round(oldValuation.exGstFineRatePerGram))} / g
                      </dd>
                    </div>
                    <div className="mt-4 flex items-baseline justify-between border-t border-[var(--border-subtle)] pt-4">
                      <dt className="font-serif-royal text-xl font-semibold text-[var(--text-primary)]">
                        Estimated Value
                      </dt>
                      <dd className="tabular-nums text-2xl font-bold tracking-tight text-[var(--gold-bright)] sm:text-3xl">
                        {formatInr(oldValuation.estimatedValueInr)}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-6 text-sm text-[var(--text-muted)]">
                    Enter gross weight and purity to estimate exchange value.
                  </p>
                )}
              </div>

              <a
                href={shop?.googleMapsUrl ?? '#visit'}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-royal-primary mt-6 inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-bold tracking-wider uppercase"
              >
                Visit Showroom for Karat Testing
              </a>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
