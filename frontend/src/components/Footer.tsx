import { MapPin, Phone } from 'lucide-react';
import type { ShopDetails } from '../types.ts';

interface FooterProps {
  shop: ShopDetails | null;
  onNavigate: (path: string) => void;
  onJumpSection: (hash: string) => void;
}

export function Footer({ shop, onNavigate, onJumpSection }: FooterProps) {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)] text-[var(--text-secondary)]">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Col 1: Brand Crest */}
        <div className="lg:col-span-4">
          <img
            src="/brand/logo-brand-compact.png"
            alt="Naveen Jewellers Since 2000"
            className="nj-brand-logo h-14 w-auto object-contain"
          />
          <p className="mt-4 max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">
            BIS hallmarked gold jewellery, silver articles, and live Jodhpur bullion rates serving
            Ratanada since 2000.
          </p>
        </div>

        {/* Col 2: Explore */}
        <div className="lg:col-span-2">
          <h3 className="text-[11px] font-bold tracking-[0.2em] text-[var(--gold-bright)] uppercase">
            Explore
          </h3>
          <ul className="mt-3 flex flex-col gap-0.5 text-xs font-medium lg:gap-2">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="inline-flex min-h-[44px] cursor-pointer items-center transition-colors hover:text-[var(--text-primary)] lg:min-h-0"
              >
                Home
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/live')}
                className="inline-flex min-h-[44px] cursor-pointer items-center transition-colors hover:text-[var(--text-primary)] lg:min-h-0"
              >
                Live Bullion Rates
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onJumpSection('calculators')}
                className="inline-flex min-h-[44px] cursor-pointer items-center transition-colors hover:text-[var(--text-primary)] lg:min-h-0"
              >
                Price Calculators
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onJumpSection('rate-card')}
                className="inline-flex min-h-[44px] cursor-pointer items-center transition-colors hover:text-[var(--text-primary)] lg:min-h-0"
              >
                Share Rate Card
              </button>
            </li>
          </ul>
        </div>

        {/* Col 3: Showroom */}
        <div className="lg:col-span-2">
          <h3 className="text-[11px] font-bold tracking-[0.2em] text-[var(--gold-bright)] uppercase">
            Showroom
          </h3>
          <ul className="mt-3 flex flex-col gap-0.5 text-xs font-medium lg:gap-2">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/about')}
                className="inline-flex min-h-[44px] cursor-pointer items-center transition-colors hover:text-[var(--text-primary)] lg:min-h-0"
              >
                About Us
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="inline-flex min-h-[44px] cursor-pointer items-center transition-colors hover:text-[var(--text-primary)] lg:min-h-0"
              >
                Contact Us
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="inline-flex min-h-[44px] cursor-pointer items-center transition-colors hover:text-[var(--text-primary)] lg:min-h-0"
              >
                Admin Price Desk
              </button>
            </li>
          </ul>
        </div>

        {/* Col 4: Visit */}
        <div className="lg:col-span-4">
          <h3 className="text-[11px] font-bold tracking-[0.2em] text-[var(--gold-bright)] uppercase">
            Visit Us · Jodhpur
          </h3>
          <div className="mt-4 space-y-2.5 text-xs">
            <p className="flex items-start gap-2 text-[var(--text-secondary)]">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--gold-primary)]" aria-hidden="true" />
              <span>
                {shop?.address ??
                  'Opposite Krishna Mandir Road, Subhash Chowk, Ratanada, Jodhpur, Rajasthan 342011'}
              </span>
            </p>
            <p className="flex items-center gap-2 text-[var(--text-secondary)]">
              <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--gold-primary)]" aria-hidden="true" />
              <a
                href={`tel:${(shop?.phoneDisplay ?? '+91 90791 05840').replace(/\s+/g, '')}`}
                className="inline-flex min-h-[44px] items-center font-semibold hover:text-[var(--gold-bright)] lg:min-h-0"
              >
                {shop?.phoneDisplay ?? '+91 90791 05840'}
              </a>
            </p>
            <p className="text-[var(--text-muted)]">
              Open Daily: {shop?.hours.displayHours ?? '10:30 AM – 8:30 PM'}
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--border-subtle)] px-4 py-5 text-center text-[11px] text-[var(--text-muted)]">
        © {new Date().getFullYear()} Naveen Jewellers, Jodhpur · Live bullion rates are indicative
        retail desk quotes; final billing follows showroom weighment &amp; purity verification.
      </div>
    </footer>
  );
}
