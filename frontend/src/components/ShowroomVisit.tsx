import { Clock, MapPin, Phone, Star } from 'lucide-react';
import type { ShopDetails } from '../types.ts';

interface ShowroomVisitProps {
  shop: ShopDetails | null;
}

export function ShowroomVisit({ shop }: ShowroomVisitProps) {
  const address =
    shop?.address ??
    'Opposite Krishna Mandir Road, Subhash Chowk, Ratanada, Jodhpur, Rajasthan 342011';
  const phoneDisplay = shop?.phoneDisplay ?? '+91 90791 05840';
  const hoursDisplay = shop?.hours.displayHours ?? '10:30 AM – 8:30 PM';
  const mapsUrl =
    shop?.googleMapsUrl ??
    'https://www.google.com/maps/place/Naveen+jewellers/@26.2766215,73.0308869,19.57z';

  return (
    <section id="visit" className="scroll-mt-24 bg-[var(--bg-page)] py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div
          className="grid gap-8 rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)] p-6 sm:p-10 lg:grid-cols-12"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold tracking-widest text-[var(--gold-bright)] uppercase">
              Trusted Since 2000 · Ratanada, Jodhpur
            </p>
            <h2 className="mt-1.5 font-serif-royal text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
              Visit Naveen Jewellers Showroom
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Walk in for BIS hallmarked gold jewellery, silver articles, live rate locking, and
              instant karat-meter purity verification on old jewellery exchange.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[var(--gold-bright)] uppercase">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  Address
                </div>
                <p className="mt-2 text-pretty text-sm font-medium text-[var(--text-primary)]">
                  {address}
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Plus Code: {shop?.plusCode ?? '72GJ+7W Jodhpur, Rajasthan'}
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[var(--gold-bright)] uppercase">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Working Hours
                </div>
                <p className="mt-2 text-sm font-medium text-[var(--text-primary)]">
                  {shop?.hours.daysLabel ?? 'Monday – Sunday'}
                </p>
                <p className="tabular-nums mt-1 text-sm font-semibold text-[var(--text-secondary)]">
                  {hoursDisplay}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6 lg:col-span-5">
            <div>
              <div
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] px-3 py-1 text-xs font-semibold text-[var(--gold-bright)]"
                style={{ backgroundColor: 'var(--gold-soft-bg)' }}
              >
                <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>
                  {shop?.rating ?? 4.9} / 5 ({shop?.reviewCount ?? 68} Google reviews)
                </span>
              </div>

              <h3 className="mt-4 font-serif-royal text-2xl font-bold text-[var(--text-primary)]">
                Speak with the Showroom Desk
              </h3>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Confirm stock availability or lock today&apos;s rate before visiting.
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-3">
              <a
                href={`tel:${phoneDisplay.replace(/\s+/g, '')}`}
                className="btn-royal-secondary inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold"
              >
                <Phone className="h-4 w-4 text-[var(--gold-bright)]" aria-hidden="true" />
                Call {phoneDisplay}
              </a>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-royal-primary inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Get Directions
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
