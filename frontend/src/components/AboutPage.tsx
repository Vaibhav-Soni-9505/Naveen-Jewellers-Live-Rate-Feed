import { Award, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { ShopDetails } from '../types.ts';

interface AboutPageProps {
  shop: ShopDetails | null;
  onNavigate: (path: string) => void;
}

export function AboutPage({ shop, onNavigate }: AboutPageProps) {
  const pillars = [
    {
      icon: Award,
      title: 'Serving Jodhpur Since 2000',
      body: 'Over two decades of family-trusted gold and silver retail craftsmanship at Subhash Chowk, Ratanada.',
    },
    {
      icon: ShieldCheck,
      title: 'BIS Hallmarked & Karat-Meter Verified',
      body: 'Every gold ornament is BIS 916 hallmarked, and old jewellery exchange is tested transparently in front of you.',
    },
    {
      icon: CheckCircle2,
      title: 'Live Bullion-Linked Pricing',
      body: 'Our online rate desk updates live with international bullion markets so showroom customers always receive fair market rates.',
    },
  ];

  return (
    <section className="mx-auto flex min-h-[calc(100svh-76px)] max-w-5xl flex-col justify-center px-4 py-8 sm:min-h-[calc(100svh-86px)] sm:px-6 sm:py-12 lg:px-8">
      <p className="text-xs font-semibold tracking-[0.22em] text-[var(--gold-bright)] uppercase">
        About Naveen Jewellers
      </p>
      <h1 className="mt-2 font-serif-royal text-4xl font-bold text-[var(--text-primary)] sm:text-5xl">
        Trusted Jewellery &amp; Bullion in Ratanada Since 2000.
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
        Located opposite Krishna Mandir Road, Subhash Chowk, Ratanada, Jodhpur, Naveen Jewellers
        combines traditional Rajasthani craftsmanship with real-time digital price transparency.
      </p>

      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {pillars.map((p) => {
          const Icon = p.icon;
          return (
            <div
              key={p.title}
              className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)] p-6"
              style={{ boxShadow: 'var(--shadow-card)' }}
            >
              <div
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-gold)] text-[var(--gold-bright)]"
                style={{ backgroundColor: 'var(--gold-soft-bg)' }}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 font-serif-royal text-2xl font-bold text-[var(--text-primary)]">
                {p.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)] sm:text-sm">
                {p.body}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => onNavigate('/live')}
          className="btn-royal-primary cursor-pointer rounded-full px-6 py-3 text-xs font-bold tracking-wider uppercase"
        >
          View Live Rates
        </button>
        <a
          href={shop?.googleMapsUrl ?? '#'}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-royal-secondary cursor-pointer rounded-full px-6 py-3 text-xs font-semibold"
        >
          Visit Showroom ({shop?.rating ?? 4.9} ★)
        </a>
      </div>
    </section>
  );
}
