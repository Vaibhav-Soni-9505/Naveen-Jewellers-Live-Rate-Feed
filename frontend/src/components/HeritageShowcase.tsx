import { ArrowRight } from 'lucide-react';

export function HeritageShowcase() {
  return (
    <section
      id="heritage"
      className="border-b border-[var(--border-subtle)] bg-[var(--bg-page)] py-14 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* 2x2 Dribbble-inspired Alternating Editorial Checkerboard (model-free studio stills) */}
        <div className="overflow-hidden rounded-sm border border-[var(--border-subtle)]">
          {/* Row 1 */}
          <div className="grid lg:grid-cols-2">
            <div className="overflow-hidden bg-[var(--bg-elevated)]">
              <img
                src="/brand/heritage-jewellery.jpg"
                alt="Handcrafted 22K gold Rajasthani Kundan necklace and sculpted gold bangles"
                className="h-80 w-full object-cover transition-transform duration-700 hover:scale-105 lg:h-[420px]"
              />
            </div>

            <div
              className="flex flex-col justify-center p-8 sm:p-12 lg:p-14"
              style={{
                background:
                  'linear-gradient(135deg, var(--bg-hero-top) 0%, var(--bg-surface) 100%)',
              }}
            >
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[var(--gold-bright)] uppercase">
                Since 2000 · Ratanada, Jodhpur
              </p>
              <h2 className="mt-2 font-serif-royal text-3xl font-semibold leading-tight text-[var(--text-primary)] sm:text-4xl">
                Creates Lasting Value for Every Occasion
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                From bridal Kundan sets to daily-wear BIS 916 hallmarked gold, every piece at
                Naveen Jewellers is billed transparently against the live rate shown on this portal
                and verified on our in-store karat meter.
              </p>
              <div className="mt-7">
                <a
                  href="#calculators"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2.5 text-xs font-semibold tracking-wide text-[var(--text-primary)] transition-colors hover:border-[var(--border-gold)]"
                >
                  <span>Estimate Jewellery Price</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          {/* Row 2 */}
          <div className="grid border-t border-[var(--border-subtle)] lg:grid-cols-2">
            <div
              className="order-2 flex flex-col justify-center p-8 sm:p-12 lg:order-1 lg:p-14"
              style={{
                background:
                  'linear-gradient(225deg, var(--bg-hero-top) 0%, var(--bg-surface) 100%)',
              }}
            >
              <p className="text-[11px] font-semibold tracking-[0.22em] text-[var(--gold-bright)] uppercase">
                Pure Bullion &amp; Fair Exchange
              </p>
              <h2 className="mt-2 font-serif-royal text-3xl font-semibold leading-tight text-[var(--text-primary)] sm:text-4xl">
                Honest Valuation for Old Gold &amp; Silver
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">
                Check the exact exchange value of your old ornaments before visiting our Subhash
                Chowk showroom, or download a timestamped Naveen Jewellers rate card to share
                with family.
              </p>
              <div className="mt-7">
                <a
                  href="#rate-card"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-5 py-2.5 text-xs font-semibold tracking-wide text-[var(--text-primary)] transition-colors hover:border-[var(--border-gold)]"
                >
                  <span>Get Today&apos;s Rate Card</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="order-1 overflow-hidden bg-[var(--bg-elevated)] lg:order-2">
              <img
                src="/brand/silver-bullion-still.jpg"
                alt="999 fine silver bullion bar and handcrafted sterling silver filigree bracelet"
                className="h-80 w-full object-cover transition-transform duration-700 hover:scale-105 lg:h-[420px]"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
