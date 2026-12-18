import { ArrowDownRight, ArrowUpRight, Clock, Minus, Radio } from 'lucide-react';
import { useIstClock } from '../hooks/useIstClock.ts';
import type { StreamConnectionState } from '../hooks/useLiveRates.ts';
import type { LiveRatesPayload, RateItemId, TickDirection } from '../types.ts';
import { AnimatedInr } from './AnimatedInr.tsx';
import { MetalTitle } from './MetalTitle.tsx';

interface HeroShowcaseProps {
  data: LiveRatesPayload | null;
  status: StreamConnectionState;
  tickKey: number;
  onOpenLivePage: (focusId?: RateItemId) => void;
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function DeltaPill({
  direction,
  steadyLabel = 'STEADY',
}: {
  direction: TickDirection;
  steadyLabel?: string;
}) {
  if (direction === 'up') {
    return (
      <span
        className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-bold sm:px-2 sm:text-[10px]"
        style={{ backgroundColor: 'var(--tick-up-bg)', color: 'var(--tick-up)' }}
      >
        <ArrowUpRight className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />
        UP
      </span>
    );
  }
  if (direction === 'down') {
    return (
      <span
        className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-bold sm:px-2 sm:text-[10px]"
        style={{ backgroundColor: 'var(--tick-down-bg)', color: 'var(--tick-down)' }}
      >
        <ArrowDownRight className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />
        DOWN
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-[var(--bg-inset)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--text-muted)] sm:px-2 sm:text-[10px]">
      <Minus className="h-2.5 w-2.5" aria-hidden="true" />
      {steadyLabel}
    </span>
  );
}

export function HeroShowcase({
  data,
  status,
  onOpenLivePage,
}: HeroShowcaseProps) {
  const istClock = useIstClock();

  return (
    <section className="relative flex flex-1 items-start overflow-hidden border-b border-[var(--border-subtle)] lg:items-center">
      {/*
        Grid layout ensures mobile order:
        1) Headline & notice
        2) Hero Live 3-Rate Card (appears ABOVE buttons on mobile!)
        3) CTA buttons & status
        Desktop places headline + CTAs tightly grouped at left beside Hero Live Card.
      */}
      <div className="mx-auto grid w-full max-w-6xl items-start gap-x-12 gap-y-5 px-4 pt-3 pb-10 sm:px-6 sm:pt-6 sm:pb-12 lg:grid-cols-12 lg:items-center lg:px-8 lg:pt-4 lg:pb-12">
        {/* 1. Headline Block */}
        <div className="order-1 min-w-0 lg:col-span-6 lg:self-end">
          {data?.noticeBanner && (
            <div
              className="hero-stagger mb-5 inline-flex max-w-full items-center rounded-full border border-[var(--border-gold)] px-3.5 py-1 text-[10px] font-semibold sm:text-[11px]"
              style={{ backgroundColor: 'var(--gold-soft-bg)', color: 'var(--gold-bright)' }}
            >
              <span className="truncate whitespace-nowrap">
                {data.noticeBanner.includes('Welcome to Naveen Jewellers, Subhash Chowk')
                  ? 'Naveen Jewellers, Ratanada · Open 10:30 AM – 8:30 PM'
                  : data.noticeBanner}
              </span>
            </div>
          )}

          <div className="hero-stagger flex items-center gap-2.5 text-xs font-semibold text-[var(--text-secondary)]">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              className="animate-sparkle shrink-0 text-[var(--gold-primary)]"
              aria-hidden="true"
            >
              <path
                fill="currentColor"
                d="M12 0L14.5 9.5L24 12L14.5 14.5L12 24L9.5 14.5L0 12L9.5 9.5Z"
              />
            </svg>
            <span className="tracking-[0.16em] uppercase">
              Subhash Chowk, Ratanada · Jodhpur
            </span>
          </div>

          <h1 className="hero-stagger mt-4 font-serif-royal text-[2.2rem] font-semibold leading-[1.06] tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-[3.35rem] xl:text-[3.7rem]">
            <span className="italic text-[var(--gold-bright)]">True</span> Gold &amp; Silver
            Worth, Priced Live Before You Visit.
          </h1>
        </div>

        {/* 2. Modern Hero Live 3-Rate Card (Top on Mobile above buttons, Right Column on Desktop) */}
        <div className="hero-arch order-2 min-w-0 lg:col-span-6 lg:row-span-2">
          <div
            className="card-sheen relative overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)]"
            style={{
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {/* Signature Dark Silk-Espresso Crest Ribbon — Single-Row Aligned on Mobile & Desktop */}
            <div className="flex flex-nowrap items-center justify-between gap-2 border-b border-[rgba(231,200,174,0.22)] bg-[#160B07] px-3 py-3 sm:px-6 sm:py-4">
              <img
                src="/brand/logo-brand-compact.png"
                alt="Naveen Jewellers Since 2000"
                className="h-9 w-auto shrink-0 object-contain sm:hidden"
              />
              <img
                src="/brand/logo-brand.png"
                alt="Naveen Jewellers Since 2000"
                className="hidden h-14 w-auto shrink-0 object-contain sm:block"
              />

              <div className="flex shrink-0 flex-nowrap items-center gap-1.5 sm:gap-2.5">
                <span
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] font-bold tracking-wide uppercase sm:gap-1.5 sm:px-3 sm:py-1 sm:text-[10px] sm:tracking-wider"
                  style={{ backgroundColor: '#963822', color: '#FAF5EC' }}
                >
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      data?.feedHealth?.isMarketClosed ||
                      data?.feedHealth?.isWeekendOffHours ||
                      data?.isRateFrozen ||
                      data?.feedHealth?.isStale
                        ? 'bg-[#E8C580]'
                        : 'animate-pulse bg-emerald-300'
                    }`}
                  />
                  {data?.isRateFrozen
                    ? 'Fixed Rate'
                    : data?.feedHealth?.marketStatus === 'weekend_closed'
                      ? 'Market Closed'
                      : data?.feedHealth?.marketStatus === 'daily_break'
                        ? 'Market Break'
                        : data?.feedHealth?.isStale
                          ? 'Cached Quote'
                          : 'Live Desk'}
                </span>
                <span className="tabular-nums whitespace-nowrap text-[10px] font-semibold text-[#E7C8AE] sm:text-[11px]">
                  {istClock}
                </span>
              </div>
            </div>

            {/* 3 Live Rate Rows — Strictly Responsive for Mobile 360px+ */}
            {!data ? (
              <div className="space-y-3 p-5 sm:p-6">
                {[1, 2, 3].map((r) => (
                  <div key={r} className="h-16 animate-pulse rounded-xl bg-[var(--bg-elevated)]" />
                ))}
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {data.items.map((item) => {
                  const shouldPulse =
                    item.isChanging !== false &&
                    !data.isRateFrozen &&
                    !data.feedHealth?.isStale &&
                    !data.feedHealth?.isMarketClosed &&
                    !data.feedHealth?.isWeekendOffHours;
                  const flashAnim = shouldPulse
                    ? item.direction === 'up'
                      ? 'flash-up'
                      : item.direction === 'down'
                        ? 'flash-down'
                        : ''
                    : '';
                  const steadyLabel = data.isRateFrozen
                    ? 'LOCKED'
                    : data.feedHealth?.marketStatus === 'weekend_closed'
                      ? 'CLOSED'
                      : data.feedHealth?.marketStatus === 'daily_break'
                        ? 'BREAK'
                        : 'STEADY';
                  const tSign = item.tChange > 0 ? '+' : '';

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenLivePage(item.id)}
                      className="hero-rate-row group flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-4 text-left transition-colors hover:bg-[var(--bg-elevated)]/65 sm:px-6"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-nowrap items-center gap-1.5 sm:gap-2">
                          <span className="font-serif-royal whitespace-nowrap text-[14px] font-bold leading-tight text-[var(--text-primary)] group-hover:text-[var(--gold-bright)] sm:text-2xl">
                            <MetalTitle name={item.name} />
                          </span>
                          <DeltaPill direction={item.direction} steadyLabel={steadyLabel} />
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)] sm:gap-2 sm:text-xs">
                          <span>{item.subtitle}</span>
                          <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-semibold">
                            Per {item.unitLabel}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div
                          className={`${flashAnim} tabular-nums inline-block rounded-lg px-1.5 py-1 text-[17px] font-bold tracking-tight sm:px-2.5 sm:text-2xl`}
                          style={{
                            color:
                              item.direction === 'up'
                                ? 'var(--tick-up)'
                                : item.direction === 'down'
                                  ? 'var(--tick-down)'
                                  : 'var(--text-primary)',
                          }}
                        >
                          <AnimatedInr value={item.sell} />
                        </div>
                        <div
                          className="tabular-nums mt-0.5 text-[11px] font-semibold"
                          style={{
                            color:
                              item.tChange > 0
                                ? 'var(--tick-up)'
                                : item.tChange < 0
                                  ? 'var(--tick-down)'
                                  : 'var(--text-muted)',
                          }}
                        >
                          {tSign}
                          {formatInr(item.tChange)} today
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Card Footer CTA */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-4 py-3 text-xs sm:px-6">
              <span className="tabular-nums text-[11px] text-[var(--text-muted)] sm:text-xs">
                {data
                  ? `XAU $${data.spot.goldUsd.toFixed(2)} · XAG $${data.spot.silverUsd.toFixed(2)} · ₹${data.spot.usdInr.toFixed(2)}`
                  : 'International spot feed'}
              </span>
              <button
                type="button"
                onClick={() => onOpenLivePage()}
                className="btn-royal-secondary inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-full px-4 text-[11px] font-bold tracking-wider uppercase sm:min-h-[36px]"
              >
                <span>Charts &amp; Weights</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-[var(--gold-bright)]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* 3. Trust Highlights, CTA Buttons & Status (Compact on Mobile Fold, Balanced on Desktop Left) */}
        <div className="order-3 min-w-0 lg:col-span-6 lg:self-start">
          {/* Fit-content Purity Highlights on Desktop/Tablet to anchor Left Column */}
          <div className="hero-stagger mb-5 hidden flex-wrap items-center gap-3 sm:flex">
            <div className="w-fit shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-4 py-3">
              <div className="font-numerals text-sm font-bold text-[var(--gold-bright)] sm:text-base">
                BIS 916
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                Hallmarked Gold
              </div>
            </div>
            <div className="w-fit shrink-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-4 py-3">
              <div className="font-numerals text-sm font-bold text-[var(--gold-bright)] sm:text-base">
                3% GST
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                Inclusive Quotes
              </div>
            </div>
          </div>

          <div className="hero-stagger flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenLivePage()}
              className="btn-royal-primary inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-4 py-3 text-[11px] font-bold tracking-[0.12em] uppercase sm:flex-none sm:px-8 sm:text-xs sm:tracking-[0.14em]"
            >
              Open Live Desk
            </button>

            <a
              href="#calculators"
              className="btn-royal-secondary inline-flex min-h-[48px] flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-4 py-3 text-[11px] font-semibold tracking-wider uppercase sm:flex-none sm:px-7 sm:text-xs"
            >
              Estimate Price →
            </a>
          </div>

          <div className="hero-stagger mt-6 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[var(--gold-primary)]" aria-hidden="true" />
              {data?.shopStatus.isOpen ? 'Showroom Open' : 'Showroom Closed'} ·{' '}
              {data?.shopStatus.hoursDisplay ?? '10:30 AM – 8:30 PM'}
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1.5">
              <Radio
                className="h-3.5 w-3.5"
                style={{
                  color:
                    data?.isRateFrozen ||
                    data?.feedHealth?.isMarketClosed ||
                    data?.feedHealth?.isStale
                      ? 'var(--gold-bright)'
                      : status === 'live'
                        ? 'var(--tick-up)'
                        : 'var(--gold-bright)',
                }}
                aria-hidden="true"
              />
              {data?.isRateFrozen
                ? 'Rates Locked'
                : data?.feedHealth?.marketStatus === 'weekend_closed'
                  ? 'Market Closed · Latest Quote'
                  : data?.feedHealth?.marketStatus === 'daily_break'
                    ? 'Market Break · Latest Quote'
                    : data?.feedHealth?.isStale
                      ? 'Cached · Delayed'
                      : status === 'live'
                        ? 'Live Stream'
                        : 'Connecting…'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
