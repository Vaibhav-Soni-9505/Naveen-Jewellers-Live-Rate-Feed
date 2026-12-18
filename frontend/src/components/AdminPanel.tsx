import {
  CheckCircle2,
  Database,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useLiveRates } from '../hooks/useLiveRates.ts';
import type {
  AdminBreakdowns,
  AdminSettings,
  AuditLogItem,
  LiveRatesPayload,
  PriceCalculationBreakdown,
  RateItemId,
} from '../types.ts';
import { computeAdminBreakdownsPreview } from '../utils/priceEnginePreview.ts';
import { MetalTitle } from './MetalTitle.tsx';

interface AdminUser {
  id: string;
  email: string;
  name: string;
}

function formatInrExact(val: number): string {
  return `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function NumberField({
  id,
  label,
  value,
  allowNegative = false,
  suffix,
  onChange,
  onFlipSign,
  placeholder,
}: {
  id: string;
  label: string;
  value: number | string;
  allowNegative?: boolean;
  suffix?: string;
  onChange: (raw: string) => void;
  onFlipSign?: () => void;
  placeholder?: string;
}) {
  const [localText, setLocalText] = useState<string>(() =>
    value === '' || value === null || value === undefined ? '' : String(value)
  );
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (isFocusedRef.current) return;
    setLocalText(value === '' || value === null || value === undefined ? '' : String(value));
  }, [value]);

  const handleTextChange = (nextRaw: string) => {
    const trimmed = nextRaw.trim();
    const pattern = allowNegative ? /^-?\d*\.?\d*$/ : /^\d*\.?\d*$/;
    if (!pattern.test(trimmed)) return;
    setLocalText(trimmed);
    onChange(trimmed);
  };

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="block text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
      >
        {label}
      </label>
      <div className="mt-1.5 flex min-h-[44px] items-center overflow-hidden rounded-xl border border-[var(--border-gold)]/45 bg-[var(--bg-inset)] transition-colors hover:border-[var(--gold-bright)] focus-within:border-[var(--gold-bright)] focus-within:ring-1 focus-within:ring-[var(--gold-bright)]/40">
        <input
          id={id}
          type="text"
          inputMode={allowNegative ? 'text' : 'decimal'}
          value={localText}
          placeholder={placeholder}
          onFocus={() => {
            isFocusedRef.current = true;
          }}
          onBlur={() => {
            isFocusedRef.current = false;
            if (localText === '' || localText === '-' || localText === '.' || localText === '-.') {
              setLocalText(value === '' || value === null || value === undefined ? '' : String(value));
            }
          }}
          onChange={(e) => handleTextChange(e.target.value)}
          className="font-numerals min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm font-semibold text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]/60"
        />
        {allowNegative && onFlipSign && (
          <button
            type="button"
            onClick={() => {
              const numeric = Number(localText);
              const nextVal = Number.isFinite(numeric) ? -numeric : 0;
              setLocalText(String(nextVal));
              onFlipSign();
            }}
            title="Toggle positive / negative (+/-)"
            className="shrink-0 cursor-pointer border-l border-[var(--border-subtle)] bg-[var(--bg-elevated)]/80 px-2.5 py-2.5 text-xs font-bold text-[var(--text-secondary)] transition-colors hover:text-[var(--gold-bright)]"
          >
            +/−
          </button>
        )}
        {suffix && (
          <span className="shrink-0 border-l border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70 px-2.5 py-2.5 text-[11px] font-semibold text-[var(--gold-bright)]">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

function parseDraftNumber(raw: string, fallback = 0): number {
  if (raw === '' || raw === '-' || raw === '.' || raw === '-.') {
    return fallback;
  }
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function FormulaColumn({
  title,
  unitLabel,
  breakdown,
  dutyPct,
  basisPct,
  purityFactor,
  marginInr,
  gstPct,
  isFrozenOverride,
}: {
  title: string;
  unitLabel: string;
  breakdown: PriceCalculationBreakdown;
  dutyPct: number;
  basisPct: number;
  purityFactor: number;
  marginInr: number;
  gstPct: number;
  isFrozenOverride?: boolean;
}) {
  const basisLabel =
    basisPct < 0
      ? `− Local Basis (${Math.abs(basisPct)}%)`
      : `+ Local Basis (${basisPct}%)`;
  const marginLabel =
    marginInr < 0
      ? `− Shop Margin (₹${Math.abs(marginInr).toLocaleString('en-IN')})`
      : `+ Shop Margin (₹${marginInr.toLocaleString('en-IN')})`;

  const rows = [
    { label: `Spot (${breakdown.weightGrams}g raw INR)`, val: formatInrExact(breakdown.rawInr) },
    { label: `+ Import Duty (${dutyPct}%)`, val: formatInrExact(breakdown.afterDutyInr) },
    { label: basisLabel, val: formatInrExact(breakdown.afterLocalBasisInr) },
    { label: `× Purity Factor (${purityFactor})`, val: formatInrExact(breakdown.afterPurityInr) },
    { label: marginLabel, val: formatInrExact(breakdown.preGstInr) },
    {
      label: `+ GST (${gstPct}% = ${formatInrExact(breakdown.gstAmountInr)})`,
      val: formatInrExact(breakdown.unroundedFinalInr),
    },
  ];

  return (
    <div className="rounded-xl border border-[var(--border-gold)]/35 bg-[var(--bg-inset)]/55 p-4">
      <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
        <div className="font-serif-royal text-lg font-bold text-[var(--text-primary)]">{title}</div>
        <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
          Per {unitLabel}
        </span>
      </div>
      <div className="mt-3 space-y-2 text-xs">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-2">
            <span className="text-[var(--text-secondary)]">{r.label}</span>
            <span className="font-numerals font-semibold text-[var(--text-primary)]">{r.val}</span>
          </div>
        ))}
        <div className="flex items-center justify-between border-t border-[var(--border-gold)]/45 pt-2.5">
          <span className="font-semibold text-[var(--gold-bright)]">
            {isFrozenOverride ? 'Fixed Rate Lock' : 'Final Quoted Rate'}
          </span>
          <span className="font-numerals text-sm font-bold text-[var(--gold-bright)]">
            ₹{breakdown.finalInr.toLocaleString('en-IN')}
          </span>
        </div>
      </div>
    </div>
  );
}

export function AdminPanel() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [storageKind, setStorageKind] = useState<string>('memory');
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [savedSettings, setSavedSettings] = useState<AdminSettings | null>(null);
  const [audits, setAudits] = useState<AuditLogItem[]>([]);
  const [liveRates, setLiveRates] = useState<LiveRatesPayload | null>(null);
  const [breakdowns, setBreakdowns] = useState<AdminBreakdowns | null>(null);
  const { data: streamRates } = useLiveRates();

  const [reason, setReason] = useState('Adjusted margin / rate settings');
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [hbGold, setHbGold] = useState('');
  const [hbSilver, setHbSilver] = useState('');
  const [calResult, setCalResult] = useState<string | null>(null);
  const [calibrating, setCalibrating] = useState(false);
  const [resettingStats, setResettingStats] = useState(false);

  const loadDashboard = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/admin/settings', { credentials: 'include' });
      if (!res.ok) return;
      const json = (await res.json()) as {
        storageKind?: string;
        settings: AdminSettings;
        audits: AuditLogItem[];
        rates: LiveRatesPayload;
        breakdowns?: AdminBreakdowns | null;
      };
      if (json.storageKind) setStorageKind(json.storageKind);
      setSettings(json.settings);
      setSavedSettings(json.settings);
      setAudits(json.audits);
      setLiveRates(json.rates);
      setBreakdowns(json.breakdowns ?? null);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetch('/api/admin/auth/me', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) return;
        const json = (await res.json()) as { admin: AdminUser; storageKind?: string };
        setAdmin(json.admin);
        if (json.storageKind) setStorageKind(json.storageKind);
        await loadDashboard();
      })
      .finally(() => setCheckingAuth(false));
  }, [loadDashboard]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as { admin?: AdminUser; error?: string };
      if (!res.ok || !json.admin) {
        setLoginError(json.error ?? 'Sign in failed.');
        return;
      }
      setAdmin(json.admin);
      setPassword('');
      await loadDashboard();
    } catch {
      setLoginError('Unable to reach authentication server.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST', credentials: 'include' });
    setAdmin(null);
    setSettings(null);
    setSavedSettings(null);
    setBreakdowns(null);
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          importDutyPct: Number(settings.importDutyPct),
          gstPct: Number(settings.gstPct),
          goldLocalBasisPct: Number(settings.goldLocalBasisPct),
          goldPurityFactor: Number(settings.goldPurityFactor),
          goldShopMarginInr: Number(settings.goldShopMarginInr),
          gold22kRatio: Number(settings.gold22kRatio),
          gold22kMarginInr: Number(settings.gold22kMarginInr),
          silverLocalBasisPct: Number(settings.silverLocalBasisPct),
          silverPurityFactor: Number(settings.silverPurityFactor),
          silverShopMarginInr: Number(settings.silverShopMarginInr),
          isRateFrozen: settings.isRateFrozen,
          frozenGold24kInr: settings.frozenGold24kInr ? Number(settings.frozenGold24kInr) : null,
          frozenGold22kInr: settings.frozenGold22kInr ? Number(settings.frozenGold22kInr) : null,
          frozenSilver999Inr: settings.frozenSilver999Inr
            ? Number(settings.frozenSilver999Inr)
            : null,
          noticeBanner: settings.noticeBanner,
          reason: reason.trim() || 'Updated price engine settings',
        }),
      });
      const json = (await res.json()) as {
        storageKind?: string;
        settings?: AdminSettings;
        audits?: AuditLogItem[];
        rates?: LiveRatesPayload;
        breakdowns?: AdminBreakdowns | null;
        error?: string;
      };
      if (!res.ok || !json.settings) {
        setSaveError(json.error ?? 'Failed to update settings.');
        return;
      }
      if (json.storageKind) setStorageKind(json.storageKind);
      setSettings(json.settings);
      setSavedSettings(json.settings);
      if (json.audits) setAudits(json.audits);
      if (json.rates) setLiveRates(json.rates);
      if (json.breakdowns !== undefined) setBreakdowns(json.breakdowns);
      setSaveMessage('Saved and broadcast live to all connected visitors.');
    } catch {
      setSaveError('Network error while saving settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    if (!settings) return;
    setSettings({
      ...settings,
      importDutyPct: 15,
      gstPct: 3,
      goldLocalBasisPct: 0.55,
      goldPurityFactor: 0.995,
      goldShopMarginInr: 0,
      gold22kRatio: 0.925,
      gold22kMarginInr: 0,
      silverLocalBasisPct: 1.65,
      silverPurityFactor: 0.999,
      silverShopMarginInr: 0,
      isRateFrozen: false,
      frozenGold24kInr: null,
      frozenGold22kInr: null,
      frozenSilver999Inr: null,
    });
    setReason('Reset price engine parameters to baseline defaults');
    setSaveMessage('Baseline defaults loaded in form — click "Save & Broadcast Live" to apply.');
  };

  const handleCalibrate = async (apply: boolean) => {
    setCalibrating(true);
    setCalResult(null);
    try {
      const res = await fetch('/api/admin/calibrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          ...(hbGold ? { targetGold995Inr: Number(hbGold) } : {}),
          ...(hbSilver ? { targetSilver999Inr: Number(hbSilver) } : {}),
          apply,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        settings?: AdminSettings;
        audits?: AuditLogItem[];
        rates?: LiveRatesPayload | null;
        breakdowns?: AdminBreakdowns | null;
        goldCalibration?: { impliedLocalBasisPct: number };
        silverCalibration?: { impliedLocalBasisPct: number };
      };
      if (!res.ok) {
        setCalResult(json.error ?? 'Calibration failed.');
        return;
      }
      const parts: string[] = [];
      if (json.goldCalibration) {
        parts.push(`Gold Local Basis -> ${json.goldCalibration.impliedLocalBasisPct}%`);
      }
      if (json.silverCalibration) {
        parts.push(`Silver Local Basis -> ${json.silverCalibration.impliedLocalBasisPct}%`);
      }
      setCalResult(`${apply ? 'Applied: ' : 'Preview: '}${parts.join(' | ')}`);
      if (apply && json.settings) {
        setSettings(json.settings);
        setSavedSettings(json.settings);
        if (json.audits) setAudits(json.audits);
        if (json.rates) setLiveRates(json.rates);
        if (json.breakdowns !== undefined) setBreakdowns(json.breakdowns);
      }
    } finally {
      setCalibrating(false);
    }
  };

  const handleResetTodayStats = async () => {
    setResettingStats(true);
    setSaveMessage(null);
    setSaveError(null);
    try {
      const res = await fetch('/api/admin/stats/reset-today', {
        method: 'POST',
        credentials: 'include',
      });
      const json = (await res.json()) as {
        rates?: LiveRatesPayload;
        settings?: AdminSettings;
        breakdowns?: AdminBreakdowns | null;
        error?: string;
      };
      if (!res.ok || !json.rates) {
        setSaveError(json.error ?? 'Failed to reset today stats.');
        return;
      }
      setLiveRates(json.rates);
      if (json.settings) {
        setSettings(json.settings);
        setSavedSettings(json.settings);
      }
      if (json.breakdowns !== undefined) setBreakdowns(json.breakdowns);
      setSaveMessage("Today's High/Low stats reset cleanly to the current live rate.");
    } catch {
      setSaveError('Network error while resetting stats.');
    } finally {
      setResettingStats(false);
    }
  };

  const activeRates = useMemo<LiveRatesPayload | null>(() => {
    if (streamRates && liveRates) {
      return Date.parse(streamRates.updatedAt) >= Date.parse(liveRates.updatedAt)
        ? streamRates
        : liveRates;
    }
    return streamRates ?? liveRates;
  }, [streamRates, liveRates]);

  const previewBreakdowns = useMemo<AdminBreakdowns | null>(() => {
    if (!settings) return breakdowns;
    if (activeRates?.spot) {
      return computeAdminBreakdownsPreview(activeRates.spot, settings);
    }
    return breakdowns;
  }, [activeRates, settings, breakdowns]);

  const hasUnsavedChanges = useMemo(() => {
    if (!settings || !savedSettings) return false;
    const keys: Array<keyof AdminSettings> = [
      'importDutyPct',
      'gstPct',
      'goldLocalBasisPct',
      'goldPurityFactor',
      'goldShopMarginInr',
      'gold22kRatio',
      'gold22kMarginInr',
      'silverLocalBasisPct',
      'silverPurityFactor',
      'silverShopMarginInr',
      'isRateFrozen',
      'frozenGold24kInr',
      'frozenGold22kInr',
      'frozenSilver999Inr',
      'noticeBanner',
    ];
    return keys.some((k) => settings[k] !== savedSettings[k]);
  }, [settings, savedSettings]);

  const previewSellByItem = useMemo<Record<RateItemId, number> | null>(() => {
    if (!previewBreakdowns) return null;
    return {
      GOLD_24K_995: previewBreakdowns.gold24k.finalInr,
      GOLD_22K: previewBreakdowns.gold22k.finalInr,
      SILVER_999_PETI: previewBreakdowns.silver999.finalInr,
    };
  }, [previewBreakdowns]);

  const textInputClass =
    'mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--border-gold)]/45 bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition-colors hover:border-[var(--gold-bright)] focus:border-[var(--gold-bright)] focus:ring-1 focus:ring-[var(--gold-bright)]/40 placeholder:text-[var(--text-muted)]/60';

  if (checkingAuth) {
    return (
      <section className="mx-auto flex flex-1 min-h-[calc(100svh-76px)] max-w-md flex-col justify-center px-4 text-center text-sm text-[var(--text-muted)] sm:min-h-[calc(100svh-86px)]">
        Checking admin session…
      </section>
    );
  }

  if (!admin) {
    return (
      <section className="mx-auto flex flex-1 min-h-[calc(100svh-76px)] w-full max-w-md flex-col justify-center px-4 py-8 sm:min-h-[calc(100svh-86px)]">
        <div
          className="overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)]"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          {/* Matching Signature Dark Silk-Espresso Crest Ribbon from Home Hero */}
          <div className="flex items-center justify-between gap-3 border-b border-[rgba(231,200,174,0.22)] bg-[#160B07] px-6 py-4">
            <img
              src="/brand/logo-brand.png"
              alt="Naveen Jewellers Since 2000"
              className="h-11 w-auto object-contain"
            />
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold tracking-wider uppercase"
              style={{ backgroundColor: '#963822', color: '#FAF5EC' }}
            >
              <ShieldCheck className="h-3 w-3 text-[#E8C580]" aria-hidden="true" />
              Admin Desk
            </span>
          </div>

          <div className="p-6 sm:p-7">
            <h1 className="font-serif-royal text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
              Showroom Price Controls
            </h1>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Authenticated access for Naveen Jewellers desk operators
            </p>

            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                >
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter admin email"
                  className={textInputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                >
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className={textInputClass}
                />
              </div>

              {loginError && (
                <p
                  role="alert"
                  className="rounded-xl px-3.5 py-2.5 text-xs font-medium"
                  style={{ backgroundColor: 'var(--tick-down-bg)', color: 'var(--tick-down)' }}
                >
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className="btn-royal-primary mt-2 w-full min-h-[48px] cursor-pointer rounded-full px-6 py-3 text-xs font-bold tracking-[0.14em] uppercase disabled:opacity-60"
              >
                {loggingIn ? 'Signing in…' : 'Sign In to Admin Desk'}
              </button>
            </form>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-6 py-3 text-[11px] text-[var(--text-muted)]">
            <span>Subhash Chowk, Ratanada · Jodhpur</span>
            <span className="font-semibold text-[var(--gold-bright)]">JWT Protected</span>
          </div>
        </div>
      </section>
    );
  }

  const gold24Item = activeRates?.items.find((i) => i.id === 'GOLD_24K_995');
  const silverItem = activeRates?.items.find((i) => i.id === 'SILVER_999_PETI');
  const compareGoldSell = previewSellByItem?.GOLD_24K_995 ?? gold24Item?.sell ?? null;
  const compareSilverSell = previewSellByItem?.SILVER_999_PETI ?? silverItem?.sell ?? null;
  const goldDiff =
    hbGold && compareGoldSell !== null && Number(hbGold) > 0
      ? compareGoldSell - Number(hbGold)
      : null;
  const silverDiff =
    hbSilver && compareSilverSell !== null && Number(hbSilver) > 0
      ? compareSilverSell - Number(hbSilver)
      : null;

  return (
    <section className="mx-auto flex-1 min-h-[calc(100svh-76px)] w-full max-w-6xl bg-transparent px-4 pt-6 pb-14 sm:min-h-[calc(100svh-86px)] sm:px-6 sm:pt-8 lg:px-8">
      {/* Header matching Home Hero Typography & Button Grammar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[var(--gold-bright)] uppercase">
            Authenticated Shop Desk · Naveen Jewellers
          </p>
          <h1 className="mt-1.5 font-serif-royal text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
            Price Engine &amp; Shop Margin Controls
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Signed in as <strong className="text-[var(--text-secondary)]">{admin.name}</strong> ({admin.email})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold"
            style={
              storageKind === 'postgresql'
                ? {
                    borderColor: 'rgba(16, 185, 129, 0.35)',
                    backgroundColor: 'var(--tick-up-bg)',
                    color: 'var(--tick-up)',
                  }
                : {
                    borderColor: 'var(--border-gold)',
                    backgroundColor: 'var(--gold-soft-bg)',
                    color: 'var(--gold-bright)',
                  }
            }
          >
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            {storageKind === 'postgresql' ? 'PostgreSQL Persisted' : 'In-Memory Preview'}
          </span>

          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={refreshing}
            className="btn-royal-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[var(--gold-bright)] ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            Sync Live
          </button>

          <button
            type="button"
            onClick={() => void handleResetTodayStats()}
            disabled={resettingStats}
            className="btn-royal-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60"
            title="Clear today's intraday High/Low baseline and start fresh from current rate"
          >
            <RotateCcw
              className={`h-3.5 w-3.5 text-[var(--gold-bright)] ${resettingStats ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {resettingStats ? 'Resetting…' : 'Reset Day Low/High'}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="btn-royal-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
          >
            <LogOut className="h-3.5 w-3.5 text-[var(--gold-bright)]" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Live 3-Metal Summary Cards + Spot Reference Bar */}
      {activeRates && (
        <div className="mt-5 space-y-3.5">
          {activeRates.feedHealth?.isStale && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-gold)] px-4 py-3 text-xs font-medium text-[var(--gold-bright)]"
              style={{ backgroundColor: 'var(--gold-soft-bg)' }}
            >
              <span>
                Upstream bullion feed is currently delayed (serving last verified market quote from{' '}
                {new Date(activeRates.feedHealth.lastLiveAt).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
                ). You can enable Rate Lock below to set manual showroom rates.
              </span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            {activeRates.items.map((item) => {
              const previewVal = previewSellByItem?.[item.id] ?? item.sell;
              const previewDelta = previewVal - item.sell;
              const showDraftPreview = Boolean(settings && hasUnsavedChanges);

              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)]"
                  style={{ boxShadow: 'var(--shadow-card)' }}
                >
                  <div className="h-1 w-full bg-gradient-to-r from-[var(--gold-primary)]/35 via-[var(--gold-bright)] to-[var(--gold-primary)]/35" />
                  <div className="p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif-royal text-base font-bold text-[var(--text-primary)]">
                        <MetalTitle name={item.name} />
                      </span>
                      <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                        Per {item.unitLabel}
                      </span>
                    </div>
                    <div className="font-numerals mt-2 text-2xl font-bold text-[var(--gold-bright)] sm:text-3xl">
                      ₹{item.sell.toLocaleString('en-IN')}
                    </div>
                    <div className="font-numerals mt-1 text-[11px] text-[var(--text-muted)]">
                      Low ₹{item.low.toLocaleString('en-IN')} · High ₹{item.high.toLocaleString('en-IN')}
                    </div>
                    {showDraftPreview && (
                      <div
                        className="font-numerals mt-2.5 flex items-center justify-between rounded-lg border border-[var(--border-gold)]/45 px-2.5 py-1.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor:
                            previewDelta > 0
                              ? 'var(--tick-up-bg)'
                              : previewDelta < 0
                                ? 'var(--tick-down-bg)'
                                : 'var(--gold-soft-bg)',
                          color:
                            previewDelta > 0
                              ? 'var(--tick-up)'
                              : previewDelta < 0
                                ? 'var(--tick-down)'
                                : 'var(--gold-bright)',
                        }}
                      >
                        <span>After Save: ₹{previewVal.toLocaleString('en-IN')}</span>
                        <span>
                          {previewDelta > 0
                            ? `+₹${previewDelta.toLocaleString('en-IN')}`
                            : previewDelta < 0
                              ? `-₹${Math.abs(previewDelta).toLocaleString('en-IN')}`
                              : 'No change'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="font-numerals flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-gold)]/45 bg-[var(--bg-surface)]/90 px-5 py-2.5 text-xs text-[var(--text-secondary)] shadow-xs">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <span>
                XAU/USD Spot:{' '}
                <strong className="text-[var(--gold-bright)]">
                  ${activeRates.spot.goldUsd.toFixed(2)}/oz
                </strong>
              </span>
              <span>
                XAG/USD Spot:{' '}
                <strong className="text-[var(--gold-bright)]">
                  ${activeRates.spot.silverUsd.toFixed(2)}/oz
                </strong>
              </span>
              <span>
                USD / INR:{' '}
                <strong className="text-[var(--text-primary)]">
                  ₹{activeRates.spot.usdInr.toFixed(2)}
                </strong>
              </span>
            </div>
            <span className="text-[var(--text-muted)]">
              {activeRates.feedHealth
                ? `${
                    activeRates.feedHealth.isStale
                      ? 'Cached · Delayed'
                      : activeRates.feedHealth.marketStatus === 'weekend_closed'
                        ? 'Market Closed'
                        : activeRates.feedHealth.marketStatus === 'daily_break'
                          ? 'Market Break'
                          : 'Live SSE'
                  } (${Math.round(activeRates.feedHealth.pollIntervalMs / 1000)}s) · Updated `
                : 'Updated '}
              {new Date(activeRates.updatedAt).toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </span>
          </div>
        </div>
      )}

      {settings && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* Left 8 Cols: Complete Editable Price Engine Card */}
          <form
            onSubmit={handleSaveSettings}
            className="overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)] lg:col-span-8"
            style={{ boxShadow: 'var(--shadow-card)' }}
          >
            {/* Dark Silk-Espresso Crest Header Matching Hero */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(231,200,174,0.22)] bg-[#160B07] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-2.5">
                <SlidersHorizontal className="h-4 w-4 text-[#E8C580]" aria-hidden="true" />
                <h2 className="font-serif-royal text-xl font-bold text-[#FAF3E8] sm:text-2xl">
                  Duty, Basis, Purity &amp; Shop Margin
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {hasUnsavedChanges && savedSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      setSettings({ ...savedSettings });
                      setSaveMessage(null);
                      setSaveError(null);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[rgba(232,197,128,0.3)] bg-transparent px-3 py-1.5 text-[11px] font-semibold text-[#E7C8AE] transition-colors hover:border-[#E8C580]"
                  >
                    Discard Unsaved
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[rgba(232,197,128,0.4)] bg-[#261812] px-3.5 py-1.5 text-[11px] font-semibold text-[#E8C580] transition-colors hover:border-[#E8C580]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset Defaults
                </button>
              </div>
            </div>

            <div className="divide-y divide-[var(--border-subtle)]">
              {/* Group 1: Global Taxes */}
              <div className="p-5 sm:p-6">
                <div className="text-[11px] font-bold tracking-[0.18em] text-[var(--gold-bright)] uppercase">
                  1 · Import Duty &amp; Tax Baseline
                </div>
                <div className="mt-3.5 grid gap-4 sm:grid-cols-2">
                  <NumberField
                    id="s-duty"
                    label="Import Duty"
                    value={settings.importDutyPct}
                    suffix="%"
                    onChange={(v) =>
                      setSettings({ ...settings, importDutyPct: parseDraftNumber(v, 0) })
                    }
                  />
                  <NumberField
                    id="s-gst"
                    label="GST"
                    value={settings.gstPct}
                    suffix="%"
                    onChange={(v) => setSettings({ ...settings, gstPct: parseDraftNumber(v, 0) })}
                  />
                </div>
              </div>

              {/* Group 2: Gold 24K & 22K */}
              <div className="p-5 sm:p-6">
                <div className="text-[11px] font-bold tracking-[0.18em] text-[var(--gold-bright)] uppercase">
                  2 · Gold 24K (995) &amp; Gold 22K Rules
                </div>
                <div className="mt-3.5 grid gap-4 sm:grid-cols-3">
                  <NumberField
                    id="s-gold-basis"
                    label="24K Local Basis"
                    allowNegative
                    value={settings.goldLocalBasisPct}
                    suffix="%"
                    onFlipSign={() =>
                      setSettings({ ...settings, goldLocalBasisPct: -settings.goldLocalBasisPct })
                    }
                    onChange={(v) =>
                      setSettings({ ...settings, goldLocalBasisPct: parseDraftNumber(v, 0) })
                    }
                  />
                  <NumberField
                    id="s-gold-purity"
                    label="24K Purity Factor"
                    value={settings.goldPurityFactor}
                    suffix="×"
                    onChange={(v) =>
                      setSettings({ ...settings, goldPurityFactor: parseDraftNumber(v, 0) })
                    }
                  />
                  <NumberField
                    id="s-gold-margin"
                    label="24K Shop Margin"
                    allowNegative
                    value={settings.goldShopMarginInr}
                    suffix="₹/10g"
                    onFlipSign={() =>
                      setSettings({ ...settings, goldShopMarginInr: -settings.goldShopMarginInr })
                    }
                    onChange={(v) =>
                      setSettings({ ...settings, goldShopMarginInr: parseDraftNumber(v, 0) })
                    }
                  />
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <NumberField
                    id="s-22k-ratio"
                    label="22K Ratio of 24K (0.925 = 92.5%)"
                    value={settings.gold22kRatio}
                    suffix="×"
                    onChange={(v) =>
                      setSettings({ ...settings, gold22kRatio: parseDraftNumber(v, 0) })
                    }
                  />
                  <NumberField
                    id="s-22k-margin"
                    label="22K Shop Margin"
                    allowNegative
                    value={settings.gold22kMarginInr}
                    suffix="₹/10g"
                    onFlipSign={() =>
                      setSettings({ ...settings, gold22kMarginInr: -settings.gold22kMarginInr })
                    }
                    onChange={(v) =>
                      setSettings({ ...settings, gold22kMarginInr: parseDraftNumber(v, 0) })
                    }
                  />
                </div>
              </div>

              {/* Group 3: Silver 999 */}
              <div className="p-5 sm:p-6">
                <div className="text-[11px] font-bold tracking-[0.18em] text-[var(--gold-bright)] uppercase">
                  3 · Silver 999 Bank Peti (1kg)
                </div>
                <div className="mt-3.5 grid gap-4 sm:grid-cols-3">
                  <NumberField
                    id="s-silver-basis"
                    label="Silver Local Basis"
                    allowNegative
                    value={settings.silverLocalBasisPct}
                    suffix="%"
                    onFlipSign={() =>
                      setSettings({
                        ...settings,
                        silverLocalBasisPct: -settings.silverLocalBasisPct,
                      })
                    }
                    onChange={(v) =>
                      setSettings({ ...settings, silverLocalBasisPct: parseDraftNumber(v, 0) })
                    }
                  />
                  <NumberField
                    id="s-silver-purity"
                    label="Silver Purity Factor"
                    value={settings.silverPurityFactor}
                    suffix="×"
                    onChange={(v) =>
                      setSettings({ ...settings, silverPurityFactor: parseDraftNumber(v, 0) })
                    }
                  />
                  <NumberField
                    id="s-silver-margin"
                    label="Silver Shop Margin"
                    allowNegative
                    value={settings.silverShopMarginInr}
                    suffix="₹/1kg"
                    onFlipSign={() =>
                      setSettings({
                        ...settings,
                        silverShopMarginInr: -settings.silverShopMarginInr,
                      })
                    }
                    onChange={(v) =>
                      setSettings({ ...settings, silverShopMarginInr: parseDraftNumber(v, 0) })
                    }
                  />
                </div>
              </div>

              {/* Group 4: Showroom Rate Lock Toggle + Banner */}
              <div className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)]/55 px-4 py-3">
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      Rate Lock / Showroom Freeze
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Serve fixed override prices below instead of live market movement
                    </div>
                  </div>
                  <button
                    id="s-freeze"
                    type="button"
                    role="switch"
                    aria-checked={settings.isRateFrozen}
                    onClick={() => setSettings({ ...settings, isRateFrozen: !settings.isRateFrozen })}
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                      settings.isRateFrozen
                        ? 'border-[var(--gold-bright)] bg-[var(--gold-primary)]'
                        : 'border-[var(--border-gold)] bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <span className="sr-only">Toggle Rate Lock</span>
                    <span
                      className={`inline-block h-5 w-5 rounded-full bg-[#FAF5EC] shadow transition-transform ${
                        settings.isRateFrozen ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {settings.isRateFrozen && (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <NumberField
                      id="f-g24"
                      label="Fixed 24K"
                      value={settings.frozenGold24kInr ?? ''}
                      suffix="₹"
                      onChange={(v) =>
                        setSettings({
                          ...settings,
                          frozenGold24kInr: v ? Math.round(parseDraftNumber(v, 0)) || null : null,
                        })
                      }
                    />
                    <NumberField
                      id="f-g22"
                      label="Fixed 22K"
                      value={settings.frozenGold22kInr ?? ''}
                      suffix="₹"
                      onChange={(v) =>
                        setSettings({
                          ...settings,
                          frozenGold22kInr: v ? Math.round(parseDraftNumber(v, 0)) || null : null,
                        })
                      }
                    />
                    <NumberField
                      id="f-s999"
                      label="Fixed Silver 999"
                      value={settings.frozenSilver999Inr ?? ''}
                      suffix="₹"
                      onChange={(v) =>
                        setSettings({
                          ...settings,
                          frozenSilver999Inr: v ? Math.round(parseDraftNumber(v, 0)) || null : null,
                        })
                      }
                    />
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="s-banner"
                      className="block text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                    >
                      Hero Top Notice Banner
                    </label>
                    <input
                      id="s-banner"
                      type="text"
                      value={settings.noticeBanner}
                      onChange={(e) => setSettings({ ...settings, noticeBanner: e.target.value })}
                      className={textInputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="s-reason"
                      className="block text-[11px] font-semibold tracking-wider text-[var(--text-secondary)] uppercase"
                    >
                      Audit Note / Reason
                    </label>
                    <input
                      id="s-reason"
                      type="text"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className={textInputClass}
                    />
                  </div>
                </div>

                {saveMessage && (
                  <div
                    className="flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--tick-up-bg)', color: 'var(--tick-up)' }}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{saveMessage}</span>
                  </div>
                )}

                {saveError && (
                  <div
                    role="alert"
                    className="rounded-xl px-3.5 py-2.5 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--tick-down-bg)', color: 'var(--tick-down)' }}
                  >
                    {saveError}
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn-royal-primary inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-full px-7 py-3 text-xs font-bold tracking-[0.12em] uppercase disabled:opacity-60"
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    {saving ? 'Saving & Broadcasting…' : 'Save & Broadcast Live'}
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Right 4 Cols: Match Himanshu Bullion + Audit Log */}
          <div className="space-y-6 lg:col-span-4">
            <div
              className="overflow-hidden rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)]"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[rgba(231,200,174,0.22)] bg-[#160B07] px-5 py-3.5">
                <h2 className="font-serif-royal text-xl font-bold text-[#FAF3E8]">
                  Match Himanshu Bullion
                </h2>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase"
                  style={{ backgroundColor: '#963822', color: '#FAF5EC' }}
                >
                  Calibrate
                </span>
              </div>

              <div className="p-5 sm:p-6">
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  Enter Himanshu Bullion&apos;s current benchmark rate to inspect the rupee gap and
                  auto-solve your Local Basis %, keeping shop margin separate.
                </p>

                <div className="mt-4 space-y-3.5">
                  <div>
                    <NumberField
                      id="cal-gold"
                      label="Himanshu Gold 995"
                      value={hbGold}
                      suffix="₹/10g"
                      placeholder="e.g. 130500"
                      onChange={setHbGold}
                    />
                    {goldDiff !== null && (
                      <p
                        className="font-numerals mt-1 text-[11px] font-semibold"
                        style={{ color: goldDiff === 0 ? 'var(--tick-up)' : 'var(--gold-bright)' }}
                      >
                        {hasUnsavedChanges ? 'Preview 24K gap:' : 'Current 24K gap:'}{' '}
                        {goldDiff > 0
                          ? `+₹${goldDiff} higher`
                          : goldDiff < 0
                            ? `₹${Math.abs(goldDiff)} lower`
                            : 'Exact match'}
                      </p>
                    )}
                  </div>

                  <div>
                    <NumberField
                      id="cal-silver"
                      label="Himanshu Silver 999"
                      value={hbSilver}
                      suffix="₹/1kg"
                      placeholder="e.g. 155000"
                      onChange={setHbSilver}
                    />
                    {silverDiff !== null && (
                      <p
                        className="font-numerals mt-1 text-[11px] font-semibold"
                        style={{ color: silverDiff === 0 ? 'var(--tick-up)' : 'var(--gold-bright)' }}
                      >
                        {hasUnsavedChanges ? 'Preview Silver gap:' : 'Current Silver gap:'}{' '}
                        {silverDiff > 0
                          ? `+₹${silverDiff} higher`
                          : silverDiff < 0
                            ? `₹${Math.abs(silverDiff)} lower`
                            : 'Exact match'}
                      </p>
                    )}
                  </div>
                </div>

                {calResult && (
                  <p
                    className="font-numerals mt-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[var(--gold-bright)]"
                    style={{ backgroundColor: 'var(--gold-soft-bg)' }}
                  >
                    {calResult}
                  </p>
                )}

                <div className="mt-4 flex gap-2.5">
                  <button
                    type="button"
                    disabled={calibrating}
                    onClick={() => handleCalibrate(false)}
                    className="btn-royal-secondary flex-1 min-h-[42px] cursor-pointer rounded-full px-3.5 py-2 text-xs font-semibold"
                  >
                    Preview Basis
                  </button>
                  <button
                    type="button"
                    disabled={calibrating}
                    onClick={() => handleCalibrate(true)}
                    className="btn-royal-primary inline-flex flex-1 min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Apply Basis
                  </button>
                </div>
              </div>
            </div>

            <div
              className="rounded-2xl border border-[var(--border-gold)]/45 bg-[var(--bg-surface)] p-5 sm:p-6"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <h2 className="font-serif-royal text-xl font-bold text-[var(--text-primary)]">
                Recent Audit Trail
              </h2>
              {audits.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--text-muted)]">No changes recorded yet.</p>
              ) : (
                <ul className="mt-3 space-y-3 text-xs">
                  {audits.slice(0, 6).map((a) => (
                    <li
                      key={a.id}
                      className="border-b border-[var(--border-subtle)] pb-2.5 last:border-0 last:pb-0"
                    >
                      <div className="font-semibold text-[var(--text-primary)]">{a.reason}</div>
                      <div className="font-numerals mt-0.5 text-[var(--text-muted)]">
                        {a.adminEmail} ·{' '}
                        {new Date(a.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Full-Width Bottom: Step-by-Step Live Price Engine Breakdown Inspector */}
          {previewBreakdowns && (
            <div
              className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)] p-5 sm:p-6 lg:col-span-12"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[11px] font-semibold tracking-widest text-[var(--gold-bright)] uppercase">
                      Live Math Inspector
                    </p>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase"
                      style={
                        hasUnsavedChanges
                          ? { backgroundColor: 'var(--gold-soft-bg)', color: 'var(--gold-bright)' }
                          : { backgroundColor: 'var(--tick-up-bg)', color: 'var(--tick-up)' }
                      }
                    >
                      {hasUnsavedChanges ? 'Live Draft Preview (Unsaved)' : 'Synced With Live Feed'}
                    </span>
                  </div>
                  <h2 className="mt-1 font-serif-royal text-2xl font-bold text-[var(--text-primary)]">
                    Current Price Engine Breakdown
                  </h2>
                </div>
                <span className="text-xs text-[var(--text-muted)]">
                  Updates live as you edit margins or rules above and syncs automatically with incoming SSE spot ticks.
                </span>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-3">
                <FormulaColumn
                  title="Gold 24K (995)"
                  unitLabel="10g"
                  breakdown={previewBreakdowns.gold24k}
                  dutyPct={settings.importDutyPct}
                  basisPct={settings.goldLocalBasisPct}
                  purityFactor={settings.goldPurityFactor}
                  marginInr={settings.goldShopMarginInr}
                  gstPct={settings.gstPct}
                  isFrozenOverride={
                    settings.isRateFrozen &&
                    typeof settings.frozenGold24kInr === 'number' &&
                    settings.frozenGold24kInr > 0
                  }
                />

                <div className="rounded-xl border border-[var(--border-gold)]/35 bg-[var(--bg-inset)]/55 p-4">
                  <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                    <div className="font-serif-royal text-lg font-bold text-[var(--text-primary)]">
                      Gold 22K (Derived)
                    </div>
                    <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                      Per 10g
                    </span>
                  </div>
                  <div className="mt-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">24K Unrounded Rate</span>
                      <span className="font-numerals font-semibold text-[var(--text-primary)]">
                        {formatInrExact(previewBreakdowns.gold22k.derivedFrom24kUnrounded)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">
                        × 22K Purity Ratio ({(previewBreakdowns.gold22k.ratioOf24k * 100).toFixed(1)}%)
                      </span>
                      <span className="font-numerals font-semibold text-[var(--text-primary)]">
                        {formatInrExact(
                          previewBreakdowns.gold22k.derivedFrom24kUnrounded *
                            previewBreakdowns.gold22k.ratioOf24k
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-secondary)]">
                        {previewBreakdowns.gold22k.marginInr < 0
                          ? `− 22K Shop Margin (₹${Math.abs(previewBreakdowns.gold22k.marginInr).toLocaleString('en-IN')})`
                          : `+ 22K Shop Margin (₹${previewBreakdowns.gold22k.marginInr.toLocaleString('en-IN')})`}
                      </span>
                      <span className="font-numerals font-semibold text-[var(--text-primary)]">
                        {formatInrExact(previewBreakdowns.gold22k.unroundedFinalInr)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-[var(--border-gold)]/45 pt-2.5">
                      <span className="font-semibold text-[var(--gold-bright)]">
                        {settings.isRateFrozen &&
                        typeof settings.frozenGold22kInr === 'number' &&
                        settings.frozenGold22kInr > 0
                          ? 'Fixed Rate Lock'
                          : 'Final Quoted Rate'}
                      </span>
                      <span className="font-numerals text-sm font-bold text-[var(--gold-bright)]">
                        ₹{previewBreakdowns.gold22k.finalInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>

                <FormulaColumn
                  title="Silver 999 Bank Peti"
                  unitLabel="1kg"
                  breakdown={previewBreakdowns.silver999}
                  dutyPct={settings.importDutyPct}
                  basisPct={settings.silverLocalBasisPct}
                  purityFactor={settings.silverPurityFactor}
                  marginInr={settings.silverShopMarginInr}
                  gstPct={settings.gstPct}
                  isFrozenOverride={
                    settings.isRateFrozen &&
                    typeof settings.frozenSilver999Inr === 'number' &&
                    settings.frozenSilver999Inr > 0
                  }
                />
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
