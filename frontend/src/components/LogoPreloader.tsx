import { useEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../hooks/useTheme.ts';

interface LogoPreloaderProps {
  theme: ThemeMode;
  ready: boolean;
  onFinish?: () => void;
}

export function LogoPreloader({ theme, onFinish }: LogoPreloaderProps) {
  const [fading, setFading] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const holdMs = reduced ? 250 : 2050;
    let dismissTimer = 0;

    const timer = window.setTimeout(() => {
      setFading(true);
      onFinishRef.current?.();
      dismissTimer = window.setTimeout(() => setDismissed(true), reduced ? 120 : 520);
    }, holdMs);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(dismissTimer);
    };
  }, []);

  if (dismissed) return null;

  return (
    <div
      aria-hidden={fading}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center transition-all duration-500 ease-out ${
        fading ? 'pointer-events-none opacity-0 scale-105' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          theme === 'dark'
            ? 'radial-gradient(circle at center, #1E120D 0%, #100805 70%, #090402 100%)'
            : 'radial-gradient(circle at center, #FAF3E8 0%, #EDE0CA 70%, #E2CEAF 100%)',
      }}
    >
      <div className="animate-logo-smooth flex flex-col items-center px-6 text-center">
        <img
          src="/brand/logo-brand.png"
          alt="Naveen Jewellers Since 2000"
          className="nj-brand-logo h-36 w-auto object-contain sm:h-44"
        />

        {/* Smooth Gold Progress Loading Bar */}
        <div className="mt-7 h-[2.5px] w-56 overflow-hidden rounded-full bg-[var(--border-subtle)]">
          <div
            className="animate-progress-fill h-full w-full rounded-full"
            style={{
              background:
                'linear-gradient(90deg, var(--gold-primary), var(--gold-bright), var(--gold-primary))',
            }}
          />
        </div>

        <p className="mt-4 text-[11px] font-semibold tracking-[0.28em] text-[var(--text-secondary)] uppercase">
          Ratanada, Jodhpur · Since 2000
        </p>
      </div>
    </div>
  );
}
