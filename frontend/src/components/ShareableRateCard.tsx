import { ArrowDownRight, ArrowUpRight, Check, Download, Share2, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useIstClock } from '../hooks/useIstClock.ts';
import type { ThemeMode } from '../hooks/useTheme.ts';
import type { LiveRatesPayload, RateItemId, ShopDetails } from '../types.ts';
import { AnimatedInr } from './AnimatedInr.tsx';
import { MetalTitle } from './MetalTitle.tsx';

interface ShareableRateCardProps {
  rates: LiveRatesPayload | null;
  shop: ShopDetails | null;
  theme: ThemeMode;
}

const PURITY_BADGE: Record<RateItemId, string> = {
  GOLD_24K_995: '995 FINE',
  GOLD_22K: '22K STD',
  SILVER_999_PETI: '999 PETI',
};

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      try {
        if ('decode' in img) await img.decode();
      } catch {
        // Ignore decode warning
      }
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function ShareableRateCard({ rates, shop, theme }: ShareableRateCardProps) {
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const cachedBlobRef = useRef<{ key: string; blob: Blob } | null>(null);
  const istClock = useIstClock();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<'download' | 'share' | null>(null);

  const isLight = theme === 'light';

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => {
      setStatusMsg((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  const istDateLabel = rates
    ? new Date(rates.feedHealth?.lastLiveAt ?? rates.updatedAt).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Today';

  const istRateTimeLabel = rates
    ? new Date(rates.feedHealth?.lastLiveAt ?? rates.updatedAt).toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      })
    : istClock;

  const isMarketInactive = Boolean(
    rates?.isRateFrozen ||
      rates?.feedHealth?.isMarketClosed ||
      rates?.feedHealth?.isWeekendOffHours ||
      rates?.feedHealth?.isStale
  );

  const cardStatusLabel = rates?.isRateFrozen
    ? 'Showroom Fixed Quote'
    : rates?.feedHealth?.marketStatus === 'weekend_closed'
      ? 'Market Closed · Closing Quote'
      : rates?.feedHealth?.marketStatus === 'daily_break'
        ? 'Market Break · Latest Quote'
        : rates?.feedHealth?.isStale
          ? 'Cached · Delayed Quote'
          : 'Live Spot-Linked Quote';

  const generateCardBlob = useCallback(async (): Promise<Blob | null> => {
    if (!rates) return null;

    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    const logo = logoImgRef.current ?? (await loadImage('/brand/logo-brand.png'));
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1380;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Theme-matched palette so Light UI outputs Light Card and Dark UI outputs Dark Card
    const palette = isLight
      ? {
          baseBg: '#FAF5EC',
          headerBg: '#EFE4D2',
          glowInner: 'rgba(180, 126, 25, 0.16)',
          glowOuter: 'rgba(250, 245, 236, 0)',
          outerBorder: '#7A4E06',
          innerBorder: 'rgba(122, 78, 6, 0.34)',
          cornerFill: '#7A4E06',
          sealFill: 'rgba(122, 78, 6, 0.11)',
          sealStroke: 'rgba(122, 78, 6, 0.44)',
          sealText: '#6D4405',
          subMetaText: '#4D3D31',
          rowBg: '#FFFFFF',
          rowStroke: '#D4C2A6',
          purityBg: '#8C3420',
          purityText: '#FAF5EC',
          titleText: '#170E09',
          subtitleText: '#6E5B4C',
          priceText: '#7A4E06',
          rangeText: '#4D3D31',
          footerBg: '#EFE4D2',
          footerStroke: '#D4C2A6',
          footerPrimary: '#6D4405',
          footerSecondary: '#4D3D31',
        }
      : {
          baseBg: '#1B110C',
          headerBg: '#100805',
          glowInner: 'rgba(232, 197, 128, 0.14)',
          glowOuter: 'rgba(27, 17, 12, 0)',
          outerBorder: 'rgba(232, 197, 128, 0.72)',
          innerBorder: 'rgba(232, 197, 128, 0.28)',
          cornerFill: '#E8C580',
          sealFill: 'rgba(232, 197, 128, 0.12)',
          sealStroke: 'rgba(232, 197, 128, 0.45)',
          sealText: '#E8C580',
          subMetaText: '#DBCAB9',
          rowBg: '#261812',
          rowStroke: 'rgba(232, 197, 128, 0.34)',
          purityBg: '#8C3B24',
          purityText: '#FAF3E8',
          titleText: '#FAF3E8',
          subtitleText: '#B6A18E',
          priceText: '#E8C580',
          rangeText: '#DBCAB9',
          footerBg: '#100805',
          footerStroke: 'rgba(232, 197, 128, 0.28)',
          footerPrimary: '#E8C580',
          footerSecondary: '#DBCAB9',
        };

    // 1. Certificate Base Background + Soft Radial Wash
    ctx.fillStyle = palette.baseBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = palette.headerBg;
    ctx.fillRect(36, 36, canvas.width - 72, 368);

    const topGlow = ctx.createRadialGradient(540, 180, 40, 540, 180, 600);
    topGlow.addColorStop(0, palette.glowInner);
    topGlow.addColorStop(1, palette.glowOuter);
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, canvas.width, 640);

    // 2. Outer & Inner Certificate Borders + Corner Diamonds
    ctx.strokeStyle = palette.outerBorder;
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

    ctx.strokeStyle = palette.innerBorder;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(54, 54, canvas.width - 108, canvas.height - 108);

    const corners: [number, number][] = [
      [54, 54],
      [canvas.width - 54, 54],
      [54, canvas.height - 54],
      [canvas.width - 54, canvas.height - 54],
    ];
    ctx.fillStyle = palette.cornerFill;
    for (const [cx, cy] of corners) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-5, -5, 10, 10);
      ctx.restore();
    }

    // 3. Brand Crest (Deep antique bronze tone in Light Mode for crisp contrast)
    if (logo) {
      const targetW = 460;
      const targetH = (logo.height / logo.width) * targetW;
      ctx.save();
      if (isLight && 'filter' in ctx) {
        ctx.filter = 'brightness(0.66) contrast(1.34) saturate(1.18)';
      }
      ctx.drawImage(logo, (canvas.width - targetW) / 2, 82, targetW, targetH);
      ctx.restore();
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = palette.titleText;
      ctx.font = '700 60px Cormorant, Georgia, serif';
      ctx.fillText('NAVEEN JEWELLERS', canvas.width / 2, 185);
    }

    // Certified Pill
    drawRoundRect(ctx, 320, 286, 440, 44, 22);
    ctx.fillStyle = palette.sealFill;
    ctx.fill();
    ctx.strokeStyle = palette.sealStroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.sealText;
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      rates.isRateFrozen
        ? 'CERTIFIED SHOWROOM RATE PASS'
        : rates.feedHealth?.isMarketClosed
          ? 'CERTIFIED CLOSING BULLION PASS'
          : 'CERTIFIED DAILY BULLION PASS',
      canvas.width / 2,
      315
    );

    ctx.fillStyle = palette.subMetaText;
    ctx.font = '600 23px Lora, Georgia, serif';
    ctx.fillText(
      `${istDateLabel} · ${istRateTimeLabel} IST · ${cardStatusLabel}`,
      canvas.width / 2,
      370
    );

    // 4. Three Metal Rate Panels (Unified Luxury Lora Numerals)
    let y = 442;
    for (const item of rates.items) {
      drawRoundRect(ctx, 88, y, canvas.width - 176, 212, 20);
      ctx.fillStyle = palette.rowBg;
      ctx.fill();
      ctx.strokeStyle = palette.rowStroke;
      ctx.lineWidth = 2;
      ctx.stroke();

      const purity = PURITY_BADGE[item.id];
      drawRoundRect(ctx, 126, y + 32, 134, 30, 15);
      ctx.fillStyle = palette.purityBg;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = palette.purityText;
      ctx.font = '700 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(purity, 126 + 67, y + 53);

      // Name in matching Lora serif so digits & text align seamlessly on baseline
      ctx.textAlign = 'left';
      ctx.fillStyle = palette.titleText;
      ctx.font = '700 34px Lora, Georgia, serif';
      ctx.fillText(item.name, 126, y + 118);

      ctx.fillStyle = palette.subtitleText;
      ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${item.subtitle} · Per ${item.unitLabel}`, 126, y + 162);

      // Rate in unified Lora editorial serif numerals
      ctx.textAlign = 'right';
      ctx.fillStyle = palette.priceText;
      ctx.font = '700 54px Lora, Georgia, serif';
      ctx.fillText(formatInr(item.sell), canvas.width - 126, y + 114);

      ctx.fillStyle = palette.rangeText;
      ctx.font = '600 22px Lora, Georgia, serif';
      ctx.fillText(
        `Low ${formatInr(item.low)}  ·  High ${formatInr(item.high)}`,
        canvas.width - 126,
        y + 162
      );

      y += 234;
    }

    // 5. Bottom Showroom Verification Stamp
    drawRoundRect(ctx, 88, 1164, canvas.width - 176, 136, 18);
    ctx.fillStyle = palette.footerBg;
    ctx.fill();
    ctx.strokeStyle = palette.footerStroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.footerPrimary;
    ctx.font = '700 24px Lora, Georgia, serif';
    ctx.fillText(
      `Call / WhatsApp: ${shop?.phoneDisplay ?? '+91 90791 05840'}  ·  10:30 AM – 8:30 PM`,
      canvas.width / 2,
      1218
    );

    ctx.fillStyle = palette.footerSecondary;
    ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      'Opposite Krishna Mandir Road, Subhash Chowk, Ratanada, Jodhpur (342011)',
      canvas.width / 2,
      1264
    );

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0);
    });
  }, [rates, shop, isLight, istDateLabel, istRateTimeLabel, cardStatusLabel]);

  // Pre-build PNG Blob cleanly whenever rates, status, or theme updates so clicks never hit popup blockers
  useEffect(() => {
    let active = true;
    const cacheKey = `${theme}:${rates?.updatedAt ?? 'none'}:${cardStatusLabel}`;
    void loadImage('/brand/logo-brand.png')
      .then((img) => {
        if (img) logoImgRef.current = img;
        return generateCardBlob();
      })
      .then((blob) => {
        if (active && blob) {
          cachedBlobRef.current = { key: cacheKey, blob };
        }
      });
    return () => {
      active = false;
    };
  }, [theme, rates?.updatedAt, cardStatusLabel, generateCardBlob]);

  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      link.remove();
      URL.revokeObjectURL(url);
    }, 8000);
  };

  const handleDownload = async () => {
    if (!rates || busyAction) return;
    setBusyAction('download');
    try {
      const cacheKey = `${theme}:${rates.updatedAt}:${cardStatusLabel}`;
      const blob =
        cachedBlobRef.current?.key === cacheKey
          ? cachedBlobRef.current.blob
          : await generateCardBlob();
      if (!blob) return;
      const filename = `naveen-jewellers-rates-${rates.shopStatus.dateIst ?? 'live'}.png`;
      triggerBlobDownload(blob, filename);
      flashStatus(isLight ? 'Light theme rate card' : 'Dark theme rate card');
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareImageOnWhatsapp = async () => {
    if (!rates || busyAction) return;
    setBusyAction('share');
    try {
      const cacheKey = `${theme}:${rates.updatedAt}:${cardStatusLabel}`;
      const cached =
        cachedBlobRef.current?.key === cacheKey ? cachedBlobRef.current.blob : null;
      const isMobileDevice = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

      if (
        isMobileDevice &&
        cached &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function'
      ) {
        const filename = `naveen-jewellers-rates-${rates.shopStatus.dateIst ?? 'live'}.png`;
        const file = new File([cached], filename, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: 'Naveen Jewellers — Live Gold & Silver Rate Card',
            });
            flashStatus(isLight ? 'Light theme rate card' : 'Dark theme rate card');
            return;
          } catch (err) {
            if ((err as Error)?.name === 'AbortError') return;
          }
        }
      }

      // Desktop browsers cannot pass binary files via wa.me URLs:
      // Copy PNG to clipboard + download PNG file, and open WhatsApp cleanly for Ctrl+V paste/attach
      window.open('https://wa.me/', '_blank', 'noopener,noreferrer');

      const blob = cached ?? (await generateCardBlob());
      if (blob) {
        const filename = `naveen-jewellers-rates-${rates.shopStatus.dateIst ?? 'live'}.png`;
        triggerBlobDownload(blob, filename);
        let copied = false;
        if (navigator.clipboard && 'ClipboardItem' in window) {
          try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            copied = true;
          } catch {
            copied = false;
          }
        }
        flashStatus(
          copied
            ? `${isLight ? 'Light' : 'Dark'} theme rate card copied — paste (Ctrl+V) in WhatsApp`
            : `${isLight ? 'Light' : 'Dark'} theme rate card saved — attach PNG in WhatsApp`
        );
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <section
      id="rate-card"
      className="scroll-mt-24 flex min-h-[calc(100svh-76px)] items-center border-b border-[var(--border-subtle)] bg-[var(--bg-section-alt)] py-10 sm:min-h-[calc(100svh-86px)] sm:py-14"
    >
      <div className="mx-auto grid w-full max-w-6xl items-center gap-x-10 gap-y-6 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* 1. Heading & Description */}
        <div className="order-1 min-w-0 lg:col-span-5 lg:self-end">
          <p className="text-xs font-semibold tracking-widest text-[var(--gold-bright)] uppercase">
            Digital Bullion Rate Pass
          </p>
          <h2 className="mt-1.5 font-serif-royal text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
            Download or share today&apos;s stamped rate card.
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            Save a high-resolution, timestamped Naveen Jewellers certificate card matched to your
            selected theme, or share it straight to WhatsApp.
          </p>
        </div>

        {/* 2. Royal Certificate Pass Preview (Below Heading, Above Buttons on Mobile) */}
        <div className="order-2 min-w-0 lg:col-span-7 lg:row-span-2">
          <div
            className="relative rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-surface)] p-2 sm:p-2.5"
            style={{ boxShadow: 'var(--shadow-card)' }}
          >
            {/* Inner Certificate Border */}
            <div className="overflow-hidden rounded-2xl border border-[var(--border-gold)]/65 bg-[var(--bg-surface)]">
              {/* Theme-Aware Certificate Header Crest */}
              <div
                className={`relative flex flex-col items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-4 sm:flex-row sm:px-7 sm:py-6 ${
                  isLight ? 'bg-[var(--bg-page)]' : 'bg-[#150A06]'
                }`}
              >
                <img
                  src="/brand/logo-brand.png"
                  alt="Naveen Jewellers Since 2000"
                  className="nj-brand-logo h-12 w-auto object-contain sm:h-16"
                />
                <div className="text-center sm:text-right">
                  <div
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] px-3 py-1 text-[10px] font-bold tracking-wide text-[var(--gold-bright)] uppercase sm:text-[11px]"
                    style={{ backgroundColor: 'var(--gold-soft-bg)' }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Certified Rate Pass</span>
                  </div>
                  <div className="tabular-nums mt-1.5 text-[11px] font-semibold text-[var(--text-secondary)] sm:text-xs">
                    {istDateLabel} · {istClock} IST
                  </div>
                </div>
              </div>

              {/* Purity Assurance Micro-Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-4 py-2 text-[10px] font-semibold tracking-wider text-[var(--gold-bright)] uppercase sm:px-7 sm:text-[11px]">
                <span>BIS Hallmarked Showroom Desk</span>
                <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isMarketInactive ? 'bg-[var(--gold-primary)]' : 'animate-pulse bg-emerald-500'
                    }`}
                  />
                  {cardStatusLabel}
                </span>
              </div>

              {/* Metal Rows */}
              <div className="divide-y divide-[var(--border-subtle)] px-3.5 sm:px-7">
                {(rates?.items ?? []).map((item) => {
                  const shouldPulse = item.isChanging !== false && !isMarketInactive;
                  const flashClass = shouldPulse
                    ? item.direction === 'up'
                      ? 'flash-up'
                      : item.direction === 'down'
                        ? 'flash-down'
                        : ''
                    : '';
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 py-3.5 sm:gap-3 sm:py-5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-2">
                          <span
                            className="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[#FFF7EE] uppercase sm:px-2 sm:text-[10px]"
                            style={{ backgroundColor: 'var(--terracotta)' }}
                          >
                            {PURITY_BADGE[item.id]}
                          </span>
                          <span className="font-serif-royal whitespace-nowrap text-[14px] font-bold leading-snug text-[var(--text-primary)] sm:text-xl">
                            <MetalTitle name={item.name} />
                          </span>
                        </div>
                        <div className="mt-1 text-[10px] font-medium text-[var(--text-muted)] sm:text-xs">
                          {item.subtitle} · Per {item.unitLabel}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end text-right">
                        <div
                          className={`${flashClass} tabular-nums inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[18px] font-bold tracking-tight sm:px-2.5 sm:text-2xl`}
                          style={{
                            color:
                              item.direction === 'up'
                                ? 'var(--tick-up)'
                                : item.direction === 'down'
                                  ? 'var(--tick-down)'
                                  : 'var(--gold-bright)',
                          }}
                        >
                          <AnimatedInr value={item.sell} />
                          {item.direction === 'up' && (
                            <ArrowUpRight
                              className="h-3.5 w-3.5 text-[var(--tick-up)] sm:h-4 sm:w-4"
                              aria-hidden="true"
                            />
                          )}
                          {item.direction === 'down' && (
                            <ArrowDownRight
                              className="h-3.5 w-3.5 text-[var(--tick-down)] sm:h-4 sm:w-4"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div className="tabular-nums mt-1 inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[9px] font-semibold text-[var(--text-secondary)] sm:gap-1.5 sm:px-2.5 sm:text-[11px]">
                          <span>L {formatInr(item.low)}</span>
                          <span className="opacity-45">|</span>
                          <span>H {formatInr(item.high)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Theme-Aware Certificate Footer Stamp */}
              <div
                className={`flex flex-col items-center justify-between gap-1 border-t border-[var(--border-subtle)] px-4 py-3 text-center text-[11px] sm:flex-row sm:px-7 sm:text-left sm:text-xs ${
                  isLight ? 'bg-[var(--bg-page)]' : 'bg-[#150A06]'
                }`}
              >
                <span className="tabular-nums whitespace-nowrap font-semibold text-[var(--gold-bright)]">
                  {shop?.phoneDisplay ?? '+91 90791 05840'} · 10:30 AM – 8:30 PM
                </span>
                <span className="whitespace-nowrap text-[var(--text-secondary)]">
                  Subhash Chowk, Ratanada, Jodhpur 342011
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Action Buttons (Below Card on Mobile, Bottom-Left on Desktop) */}
        <div className="order-3 min-w-0 lg:col-span-5 lg:self-start">
          <div className="flex flex-wrap gap-3">
            <button
              id="btn-download-rate-card"
              type="button"
              disabled={!rates || busyAction !== null}
              onClick={handleDownload}
              className="btn-royal-primary inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-bold tracking-wider uppercase disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {busyAction === 'download' ? 'Preparing PNG…' : 'Download PNG Card'}
            </button>

            <button
              id="btn-share-rate-card"
              type="button"
              disabled={!rates || busyAction !== null}
              onClick={handleShareImageOnWhatsapp}
              className="btn-royal-secondary inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-bold tracking-wider uppercase disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              <Share2 className="h-4 w-4 text-[var(--gold-bright)]" aria-hidden="true" />
              {busyAction === 'share' ? 'Preparing Card…' : 'Share Card on WhatsApp'}
            </button>
          </div>

          {statusMsg && (
            <div
              role="status"
              className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[var(--border-gold)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)] shadow-xs"
            >
              <Check className="h-4 w-4 shrink-0 text-[var(--tick-up)]" aria-hidden="true" />
              <span>{statusMsg}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
