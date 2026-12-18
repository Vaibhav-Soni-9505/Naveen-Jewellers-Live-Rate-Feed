import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  Clock,
  Lock,
  Minus,
  Radio,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useIstClock } from '../hooks/useIstClock.ts';
import type { PricePoint, RateHistoryMap, StreamConnectionState } from '../hooks/useLiveRates.ts';
import type { LiveRateItem, LiveRatesPayload, RateItemId, TickDirection } from '../types.ts';
import { AnimatedInr } from './AnimatedInr.tsx';
import { MetalTitle } from './MetalTitle.tsx';

interface LiveRateBoardProps {
  data: LiveRatesPayload | null;
  history: RateHistoryMap;
  status: StreamConnectionState;
  tickKey: number;
  errorMessage: string | null;
  activeMetal: RateItemId;
  onChangeActiveMetal: (id: RateItemId) => void;
  onSelectMetalForCalc: (id: RateItemId) => void;
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

/**
 * Minimal vector bullion emblem identifying Gold 24K (ingot), Gold 22K (coin),
 * and Silver 999 Bank Peti (sterling bar) cleanly at compact UI sizes.
 */
function MetalEmblem({ id }: { id: RateItemId }) {
  if (id === 'SILVER_999_PETI') {
    return (
      <div
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-400/35 bg-gradient-to-br from-slate-200/20 via-slate-400/10 to-slate-700/20 shadow-inner sm:h-13 sm:w-13"
        aria-hidden="true"
      >
        <svg viewBox="0 0 40 40" className="h-8 w-8">
          <defs>
            <linearGradient id="nj-silver-top" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="55%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient id="nj-silver-side" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
          </defs>
          {/* Minimal 3D Silver Bank Bar */}
          <polygon points="8,14 30,9 35,16 13,21" fill="url(#nj-silver-top)" />
          <polygon points="8,14 13,21 13,30 6,23" fill="#64748B" />
          <polygon points="13,21 35,16 35,25 13,30" fill="url(#nj-silver-side)" />
          <line x1="15" y1="15.5" x2="27" y2="12.8" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  if (id === 'GOLD_22K') {
    return (
      <div
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-gold)] bg-gradient-to-br from-[#F3CF7A]/20 via-[#C89328]/10 to-[#6D4405]/20 shadow-inner sm:h-13 sm:w-13"
        aria-hidden="true"
      >
        <svg viewBox="0 0 40 40" className="h-8 w-8">
          <defs>
            <linearGradient id="nj-gold22-coin" x1="0.1" y1="0" x2="0.9" y2="1">
              <stop offset="0%" stopColor="#FCE79C" />
              <stop offset="50%" stopColor="#D4A243" />
              <stop offset="100%" stopColor="#8B5A0B" />
            </linearGradient>
          </defs>
          {/* Dual minimal Sovereign Bullion Coins */}
          <circle cx="23" cy="18" r="10.5" fill="#9A6B16" opacity="0.55" />
          <circle cx="18" cy="21" r="11" fill="url(#nj-gold22-coin)" stroke="#FFF3C4" strokeOpacity="0.5" strokeWidth="1" />
          <circle cx="18" cy="21" r="7.5" fill="none" stroke="#6D4405" strokeOpacity="0.45" strokeWidth="1" />
          <circle cx="18" cy="21" r="2.2" fill="#FFF7D6" fillOpacity="0.7" />
        </svg>
      </div>
    );
  }

  // GOLD_24K_995
  return (
    <div
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-gold)] bg-gradient-to-br from-[#FBE094]/22 via-[#D49D35]/12 to-[#7A4E06]/25 shadow-inner sm:h-13 sm:w-13"
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="h-8 w-8">
        <defs>
          <linearGradient id="nj-gold24-top" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFF0B8" />
            <stop offset="52%" stopColor="#E4B44C" />
            <stop offset="100%" stopColor="#A67014" />
          </linearGradient>
          <linearGradient id="nj-gold24-side" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#B8801C" />
            <stop offset="100%" stopColor="#6D4405" />
          </linearGradient>
        </defs>
        {/* Minimal 3D 24K Bullion Ingot */}
        <polygon points="7,15 29,9 35,15 13,21" fill="url(#nj-gold24-top)" />
        <polygon points="7,15 13,21 13,30 5,24" fill="#8C5809" />
        <polygon points="13,21 35,15 35,24 13,30" fill="url(#nj-gold24-side)" />
        <line x1="14.5" y1="15.8" x2="27" y2="12.5" stroke="#FFFBEB" strokeOpacity="0.72" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function TickBadge({
  direction,
  steadyLabel = 'Steady',
}: {
  direction: TickDirection;
  steadyLabel?: string;
}) {
  if (direction === 'up') {
    return (
      <span
        className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
        style={{ backgroundColor: 'var(--tick-up-bg)', color: 'var(--tick-up)' }}
      >
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Up</span>
      </span>
    );
  }
  if (direction === 'down') {
    return (
      <span
        className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
        style={{ backgroundColor: 'var(--tick-down-bg)', color: 'var(--tick-down)' }}
      >
        <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Down</span>
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-full bg-[var(--bg-inset)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
      <Minus className="h-3 w-3" aria-hidden="true" />
      <span>{steadyLabel}</span>
    </span>
  );
}

/**
 * Builds a smooth Catmull-Rom cubic Bezier SVG path clamped inside [padY, height - padY]
 * so curves stay fluid without overflowing bounds.
 */
function buildSmoothSpline(
  coords: Array<{ x: number; y: number }>,
  minY: number,
  maxY: number
): string {
  if (coords.length < 2) return '';
  const clampY = (val: number) => Math.max(minY, Math.min(maxY, val));
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i === 0 ? i : i - 1];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[i + 2 < coords.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function InteractiveAreaChart({
  item,
  points,
  isFeedStale,
}: {
  item: LiveRateItem;
  points: PricePoint[];
  isFeedStale?: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  // Strictly plot genuine live ticks received for this metal — never fabricate synthetic points
  const series: PricePoint[] = useMemo(() => {
    if (points.length >= 2) return points;
    const only = points[0] ?? { price: item.sell, timeLabel: 'Live Now' };
    return [
      { ...only, timeLabel: `${only.timeLabel} (Start)` },
      { price: item.sell, timeLabel: points[0]?.timeLabel ?? 'Live Now' },
    ];
  }, [item.sell, points]);

  const realTickCount = Math.max(1, points.length);

  const width = 480;
  const height = 240;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 18;
  const padBottom = 16;

  const prices = series.map((p) => p.price);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const midPrice = Math.round((minPrice + maxPrice) / 2);
  const isFlat = maxPrice === minPrice;
  const span = maxPrice - minPrice || 1;

  const coords = series.map((pt, idx) => {
    const xPct = (idx / Math.max(1, series.length - 1)) * 100;
    const norm = isFlat ? 0.5 : (pt.price - minPrice) / span;
    const x = padLeft + (xPct / 100) * (width - padLeft - padRight);
    const y = height - padBottom - norm * (height - padTop - padBottom);
    const yPct = (y / height) * 100;
    const svgXPct = (x / width) * 100;
    return { x, y, svgXPct, yPct, ...pt };
  });

  const linePath = buildSmoothSpline(coords, padTop, height - padBottom);
  const last = coords[coords.length - 1];
  const first = coords[0];
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${(height - padBottom).toFixed(1)} L ${first.x.toFixed(1)} ${(height - padBottom).toFixed(1)} Z`;

  const activePoint = hoverIdx !== null && coords[hoverIdx] ? coords[hoverIdx] : last;
  const strokeColor =
    item.direction === 'up'
      ? 'var(--tick-up)'
      : item.direction === 'down'
        ? 'var(--tick-down)'
        : 'var(--gold-bright)';

  const gradId = `nj-chart-grad-${item.id}`;
  const isPositiveDay = item.tChange >= 0;
  const spreadAmount = Math.max(0, item.high - item.low);

  return (
    <div className="flex flex-1 flex-col">
      {/* Chart Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-widest text-[var(--gold-bright)] uppercase">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Live Session Curve</span>
            </span>
            <span className="font-numerals rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-semibold tracking-normal text-[var(--text-secondary)]">
              {realTickCount} {realTickCount === 1 ? 'tick' : 'ticks'}
            </span>
            {isFeedStale && (
              <span
                className="rounded-full border border-[var(--border-gold)] px-2 py-0.5 text-[10px] font-semibold tracking-normal text-[var(--gold-bright)] normal-case"
                style={{ backgroundColor: 'var(--gold-soft-bg)' }}
              >
                Delayed · Last Live Curve
              </span>
            )}
          </div>
          <div className="mt-1 font-serif-royal text-xl font-bold text-[var(--text-primary)] sm:text-[22px]">
            <MetalTitle name={item.name} />
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-numerals text-xl font-bold text-[var(--gold-bright)] sm:text-2xl">
            {formatInr(activePoint.price)}
          </div>
          <div className="font-numerals mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
            {activePoint.timeLabel}
          </div>
        </div>
      </div>

      {/* Expanded Chart Stage — Occupies Vertical Body Cleanly */}
      <div
        className="relative mt-3.5 flex flex-1 flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)]/45 p-3 sm:p-3.5"
        style={{ minHeight: '220px' }}
      >
        {/* Top Y-Axis Ceiling Label & Live Delta Badge */}
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-numerals font-semibold text-[var(--text-muted)]">
            Chart High {formatInr(maxPrice)}
          </span>
          <span
            className="font-numerals rounded-full px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: isPositiveDay ? 'var(--tick-up-bg)' : 'var(--tick-down-bg)',
              color: isPositiveDay ? 'var(--tick-up)' : 'var(--tick-down)',
            }}
          >
            {item.tChange > 0 ? '+' : ''}
            {formatInr(item.tChange)} today
          </span>
        </div>

        {/* SVG Chart Container Filling Full Middle Area */}
        <div
          className="relative my-1.5 w-full flex-1 min-h-[155px] sm:min-h-[185px]"
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Mid Price Reference Pill */}
          <div className="pointer-events-none absolute top-1/2 left-0 z-10 -translate-y-1/2 rounded bg-[var(--bg-surface)]/85 px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)] backdrop-blur-[2px]">
            {formatInr(midPrice)}
          </div>

          <svg
            key={item.id}
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="none"
            className="h-full w-full overflow-visible"
            role="img"
            aria-label={`Live intraday price trend for ${item.name}`}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
                <stop offset="70%" stopColor={strokeColor} stopOpacity="0.08" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Subtle horizontal reference grid lines */}
            {[0.2, 0.5, 0.8].map((pct) => {
              const y = padTop + pct * (height - padTop - padBottom);
              return (
                <line
                  key={pct}
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="var(--border-subtle)"
                  strokeDasharray="3 5"
                  strokeWidth="1"
                />
              );
            })}

            {/* Area Fill */}
            <path d={areaPath} fill={`url(#${gradId})`} className="animate-chart-area" />

            {/* Base Drawn Spline Curve */}
            <path
              d={linePath}
              pathLength={100}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="animate-chart-line"
            />

            {/* Continuous Travelling Shimmer Pulse Along Curve */}
            <path
              d={linePath}
              pathLength={100}
              fill="none"
              stroke="#FFF8E1"
              strokeOpacity="0.55"
              strokeWidth="3"
              strokeLinecap="round"
              className="animate-chart-flow"
            />

            {/* Interactive Hover Hit Columns */}
            {coords.map((pt, idx) => (
              <rect
                key={`${pt.timeLabel}-${idx}`}
                x={pt.x - width / coords.length / 2}
                y={0}
                width={width / coords.length}
                height={height}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(idx)}
                onClick={() => setHoverIdx(idx)}
                className="cursor-crosshair"
              />
            ))}
          </svg>

          {/* Crisp Non-Distorted Vertical Hairline & Pulsing Live Beacon Overlay */}
          <div
            className="pointer-events-none absolute inset-y-0 transition-all duration-150"
            style={{ left: `${activePoint.svgXPct}%` }}
          >
            <div
              className="h-full w-px opacity-60"
              style={{
                background: `linear-gradient(to bottom, transparent, var(--border-gold), transparent)`,
              }}
            />
          </div>

          <div
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-150"
            style={{
              left: `${activePoint.svgXPct}%`,
              top: `${activePoint.yPct}%`,
            }}
          >
            <span
              className="animate-beacon-ping absolute inset-0 rounded-full"
              style={{ backgroundColor: strokeColor }}
            />
            <span
              className="relative block h-3 w-3 rounded-full border-2 shadow-sm"
              style={{
                backgroundColor: strokeColor,
                borderColor: 'var(--bg-surface)',
              }}
            />
          </div>
        </div>

        {/* Bottom X-Axis Labels */}
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)]/70 pt-2 text-[10px] font-medium text-[var(--text-muted)]">
          <span className="font-numerals">Chart Low {formatInr(minPrice)}</span>
          <span className="font-numerals">{series[0]?.timeLabel}</span>
          <span className="font-numerals font-semibold text-[var(--gold-bright)]">
            {series[series.length - 1]?.timeLabel}
          </span>
        </div>
      </div>

      {/* Compact Session Metrics Strip */}
      <div className="mt-3.5 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-3 py-2">
          <div className="text-[10px] font-medium tracking-wide text-[var(--text-muted)] uppercase">
            Day Low
          </div>
          <div className="font-numerals mt-0.5 text-xs font-bold text-[var(--text-primary)]">
            {formatInr(item.low)}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-3 py-2">
          <div className="text-[10px] font-medium tracking-wide text-[var(--text-muted)] uppercase">
            Day Spread
          </div>
          <div className="font-numerals mt-0.5 text-xs font-bold text-[var(--gold-bright)]">
            {formatInr(spreadAmount)}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-3 py-2">
          <div className="text-[10px] font-medium tracking-wide text-[var(--text-muted)] uppercase">
            Day High
          </div>
          <div className="font-numerals mt-0.5 text-xs font-bold text-[var(--text-primary)]">
            {formatInr(item.high)}
          </div>
        </div>
      </div>
    </div>
  );
}

function QuickWeightGrid({ item }: { item: LiveRateItem }) {
  const unitGrams = item.unitLabel === '1kg' ? 1000 : 10;
  const perGram = item.sell / unitGrams;

  const presets =
    item.unitLabel === '1kg'
      ? [
          { label: '10 g', grams: 10 },
          { label: '100 g', grams: 100 },
          { label: '500 g', grams: 500 },
          { label: '1 kg', grams: 1000 },
        ]
      : [
          { label: '1 g', grams: 1 },
          { label: '8 g (1 Sov.)', grams: 8 },
          { label: '10 g', grams: 10 },
          { label: '1 Tola', grams: 11.6638 },
        ];

  return (
    <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
      <div className="text-[11px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
        Quick Weight Rates ({item.name})
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        {presets.map((p) => (
          <div
            key={p.label}
            className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs transition-colors duration-200 hover:border-[var(--border-gold)]"
          >
            <span className="font-medium text-[var(--text-secondary)]">{p.label}</span>
            <span className="font-numerals font-bold text-[var(--text-primary)]">
              {formatInr(perGram * p.grams)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function LiveRateBoard({
  data,
  history,
  status,
  errorMessage,
  activeMetal,
  onChangeActiveMetal,
  onSelectMetalForCalc,
}: LiveRateBoardProps) {
  const activeItem = data?.items.find((i) => i.id === activeMetal) ?? data?.items[0] ?? null;
  const istClock = useIstClock();

  return (
    <section
      id="live-rates"
      className="flex-1 min-h-[calc(100svh-76px)] border-b border-[var(--border-subtle)] bg-transparent pt-4 pb-8 sm:min-h-[calc(100svh-86px)] sm:pt-5 sm:pb-10"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section Heading Row */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-widest text-[var(--gold-bright)] uppercase">
              Live Bullion Rates
            </p>
            <h2 className="mt-1.5 font-serif-royal text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
              Today&apos;s Jodhpur Metal Desk
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              All rates are updated live and inclusive of 3% GST.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {data?.isRateFrozen ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] px-3.5 py-1.5 font-semibold text-[var(--gold-bright)]"
                style={{ backgroundColor: 'var(--gold-soft-bg)' }}
              >
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Rates Locked
              </span>
            ) : data?.feedHealth?.isStale ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] px-3.5 py-1.5 font-semibold text-[var(--gold-bright)]"
                style={{ backgroundColor: 'var(--gold-soft-bg)' }}
                title={
                  data.feedHealth.reason ??
                  'Upstream spot provider is temporarily delayed; showing last verified market quote.'
                }
              >
                <Radio className="h-3.5 w-3.5 text-[var(--gold-bright)]" aria-hidden="true" />
                Cached · Delayed
              </span>
            ) : data?.feedHealth?.isMarketClosed ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] px-3.5 py-1.5 font-semibold text-[var(--gold-bright)]"
                style={{ backgroundColor: 'var(--gold-soft-bg)' }}
                title="International bullion market is in maintenance break or weekend closure; showing latest recorded quote."
              >
                <Clock className="h-3.5 w-3.5 text-[var(--gold-bright)]" aria-hidden="true" />
                {data.feedHealth.marketStatus === 'weekend_closed'
                  ? 'Market Closed'
                  : 'Market Break · Latest Quote'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--bg-surface)] px-3.5 py-1.5 font-semibold text-[var(--text-primary)]">
                <Radio
                  className="h-3.5 w-3.5"
                  style={{ color: status === 'live' ? 'var(--tick-up)' : 'var(--gold-bright)' }}
                  aria-hidden="true"
                />
                {status === 'live' ? 'Live Stream' : 'Reconnecting…'}
              </span>
            )}

            <span className="font-numerals rounded-full border border-[var(--border-gold)]/70 bg-[var(--bg-surface)] px-3.5 py-1.5 font-medium text-[var(--text-secondary)]">
              IST {istClock}
            </span>
          </div>
        </div>

        {/* Global Spot Reference Strip */}
        {data && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-gold)]/45 bg-[var(--bg-surface)]/90 px-5 py-2.5 text-xs shadow-xs">
            <div className="font-numerals flex flex-wrap items-center gap-x-6 gap-y-1.5 text-[var(--text-secondary)]">
              <span>
                XAU/USD Spot:{' '}
                <strong className="text-[var(--gold-bright)]">
                  ${data.spot.goldUsd.toFixed(2)}/oz
                </strong>
              </span>
              <span>
                XAG/USD Spot:{' '}
                <strong className="text-[var(--gold-bright)]">
                  ${data.spot.silverUsd.toFixed(2)}/oz
                </strong>
              </span>
              <span>
                USD / INR:{' '}
                <strong className="text-[var(--text-primary)]">
                  ₹{data.spot.usdInr.toFixed(2)}
                </strong>
              </span>
            </div>
            <span className="font-numerals text-[var(--text-muted)]">
              {data.feedHealth?.isStale
                ? 'Last live quote '
                : data.feedHealth?.isMarketClosed
                  ? 'Last closing quote '
                  : 'Updated '}
              {new Date(data.feedHealth?.lastLiveAt ?? data.updatedAt).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          </div>
        )}

        {/* 12-Column Cockpit: 3 Minimal-Emblem Rate Cards + Full-Height Live Session Chart */}
        {errorMessage && !data ? (
          <div
            className="mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm"
            style={{ color: 'var(--tick-down)' }}
          >
            {errorMessage}. Ensure the backend server is running on port 4000.
          </div>
        ) : !data ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-36 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />
              ))}
            </div>
            <div className="h-[480px] animate-pulse rounded-2xl bg-[var(--bg-surface)] lg:col-span-5" />
          </div>
        ) : (
          <div className="mt-4 grid items-stretch gap-5 lg:grid-cols-12">
            {/* Left 7 Cols: 3 Interactive Rate Cards */}
            <div className="flex flex-col justify-between gap-3.5 lg:col-span-7">
              {data.items.map((item) => {
                const isSelected = activeItem?.id === item.id;
                const unitGrams = item.unitLabel === '1kg' ? 1000 : 10;
                const perGram = item.sell / unitGrams;
                const tSign = item.tChange > 0 ? '+' : '';
                const pctChange =
                  item.sell - item.tChange > 0
                    ? (item.tChange / (item.sell - item.tChange)) * 100
                    : 0;
                const pctSign = pctChange > 0 ? '+' : '';
                const rangeSpan = item.high - item.low;
                const rangePct =
                  rangeSpan > 0
                    ? Math.max(4, Math.min(96, ((item.sell - item.low) / rangeSpan) * 100))
                    : 50;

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
                  ? 'Locked'
                  : data.feedHealth?.marketStatus === 'weekend_closed'
                    ? 'Closed'
                    : data.feedHealth?.marketStatus === 'daily_break'
                      ? 'Break'
                      : 'Steady';

                return (
                  <div
                    key={item.id}
                    onClick={() => onChangeActiveMetal(item.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onChangeActiveMetal(item.id);
                      }
                    }}
                    className={`group relative flex-1 cursor-pointer rounded-2xl border p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 ${
                      isSelected
                        ? 'border-[var(--gold-primary)] bg-[var(--bg-surface)] ring-1 ring-[var(--gold-primary)]/45'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-gold)]'
                    }`}
                    style={{ boxShadow: 'var(--shadow-card)' }}
                  >
                    <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3.5">
                        <MetalEmblem id={item.id} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-serif-royal text-lg font-bold tracking-wide text-[var(--text-primary)] sm:text-[19px]">
                              <MetalTitle name={item.name} />
                            </h3>
                            <TickBadge direction={item.direction} steadyLabel={steadyLabel} />
                          </div>
                          <p className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
                            {item.subtitle} · Per {item.unitLabel}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-left sm:text-right">
                        <div
                          className={`${flashAnim} inline-flex items-baseline gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] px-4 py-2`}
                        >
                          <span
                            className="font-numerals text-2xl font-bold tracking-tight sm:text-3xl"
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
                          </span>
                          <span className="whitespace-nowrap text-xs font-medium text-[var(--text-muted)]">
                            / {item.unitLabel}
                          </span>
                        </div>
                        <div className="font-numerals mt-1 text-xs text-[var(--text-secondary)]">
                          {formatInr(perGram)} / gram
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-3.5">
                      <div className="min-w-[160px] flex-1 max-w-xs">
                        <div className="font-numerals flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]">
                          <span>Day Low {formatInr(item.low)}</span>
                          <span>Day High {formatInr(item.high)}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-[var(--bg-inset)]">
                          <div
                            className="h-1.5 rounded-full transition-all duration-300"
                            style={{
                              width: `${rangePct.toFixed(0)}%`,
                              backgroundColor: 'var(--gold-primary)',
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span
                          className="font-numerals text-xs font-semibold"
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
                          {formatInr(item.tChange)} ({pctSign}
                          {pctChange.toFixed(2)}%)
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectMetalForCalc(item.id);
                          }}
                          className="btn-royal-primary inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold tracking-wide"
                        >
                          <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                          Estimate
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right 5 Cols: Full-Height Animated Session Chart + Quick Weight Table */}
            <div
              className="flex h-full flex-col rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)] p-5 sm:p-6 lg:col-span-5"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              {activeItem && (
                <>
                  <InteractiveAreaChart
                    item={activeItem}
                    points={history[activeItem.id] ?? []}
                    isFeedStale={data.feedHealth?.isStale}
                  />
                  <QuickWeightGrid item={activeItem} />
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
