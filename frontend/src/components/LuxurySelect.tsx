import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

export interface LuxurySelectOption {
  value: string;
  label: string;
}

interface LuxurySelectProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: LuxurySelectOption[];
  ariaLabel?: string;
}

/**
 * Custom accessible listbox dropdown styled for Light Champagne & Dark Obsidian-Gold themes,
 * constrained strictly to the parent box width so mobile popups never overflow the viewport.
 */
export function LuxurySelect({
  id,
  value,
  onChange,
  options,
  ariaLabel,
}: LuxurySelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const listboxId = useId();

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative mt-1.5 w-full min-w-0">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={`flex min-h-[46px] w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border bg-[var(--bg-inset)] px-3.5 py-2.5 text-left text-sm font-medium text-[var(--text-primary)] transition-colors ${
          open
            ? 'border-[var(--gold-bright)] ring-1 ring-[var(--gold-bright)]/40'
            : 'border-[var(--border-gold)]/45 hover:border-[var(--gold-bright)]'
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{selected?.label ?? ''}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--gold-bright)] transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-labelledby={id}
          className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-60 w-full overflow-y-auto rounded-xl border border-[var(--border-gold)] bg-[var(--bg-elevated)] p-1.5 shadow-2xl"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex min-h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    isSelected
                      ? 'bg-[var(--gold-soft-bg)] font-semibold text-[var(--gold-bright)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-[var(--gold-bright)]" aria-hidden="true" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
