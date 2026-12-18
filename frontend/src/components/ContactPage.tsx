import { Clock, MapPin, Phone, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { ShopDetails } from '../types.ts';
import { LuxurySelect } from './LuxurySelect.tsx';

interface ContactPageProps {
  shop: ShopDetails | null;
}

export function ContactPage({ shop }: ContactPageProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [topic, setTopic] = useState('Live Rate Booking / Lock');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const lines = [
      `Namaste Naveen Jewellers,`,
      `Name: ${name}`,
      `Phone: ${phone}`,
      `Enquiry: ${topic}`,
      message ? `Notes: ${message}` : '',
    ].filter(Boolean);
    const targetPhone = shop?.phoneE164 ?? '919079105840';
    window.open(`https://wa.me/${targetPhone}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank');
  };

  const inputClass =
    'mt-1.5 min-h-[46px] w-full min-w-0 rounded-xl border border-[var(--border-gold)]/45 bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] outline-none transition-colors hover:border-[var(--gold-bright)] focus:border-[var(--gold-bright)] focus:ring-1 focus:ring-[var(--gold-bright)]/40';

  return (
    <section className="mx-auto flex min-h-[calc(100svh-76px)] max-w-6xl flex-col justify-center px-4 py-8 sm:min-h-[calc(100svh-86px)] sm:px-6 sm:py-12 lg:px-8">
      <p className="text-xs font-semibold tracking-[0.22em] text-[var(--gold-bright)] uppercase">
        Showroom Support
      </p>
      <h1 className="mt-2 font-serif-royal text-4xl font-bold text-[var(--text-primary)] sm:text-5xl">
        Contact Naveen Jewellers
      </h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[var(--gold-bright)] uppercase">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Showroom Address
            </div>
            <p className="mt-2 text-sm text-[var(--text-primary)]">
              {shop?.address ??
                'Opposite Krishna Mandir Road, Subhash Chowk, Ratanada, Jodhpur, Rajasthan 342011'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Plus Code: {shop?.plusCode ?? '72GJ+7W Jodhpur, Rajasthan'}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[var(--gold-bright)] uppercase">
              <Phone className="h-4 w-4" aria-hidden="true" />
              Direct Desk
            </div>
            <a
              href={`tel:${(shop?.phoneDisplay ?? '+91 90791 05840').replace(/\s+/g, '')}`}
              className="mt-2 inline-block text-base font-bold text-[var(--text-primary)] hover:text-[var(--gold-bright)]"
            >
              {shop?.phoneDisplay ?? '+91 90791 05840'}
            </a>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[var(--gold-bright)] uppercase">
              <Clock className="h-4 w-4" aria-hidden="true" />
              Hours
            </div>
            <p className="mt-2 text-sm text-[var(--text-primary)]">
              Monday – Sunday · {shop?.hours.displayHours ?? '10:30 AM – 8:30 PM'}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-surface)] p-6 sm:p-8 lg:col-span-7"
          style={{ boxShadow: 'var(--shadow-card)' }}
        >
          <h2 className="font-serif-royal text-2xl font-bold text-[var(--text-primary)]">
            Send a Showroom Enquiry
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="c-name" className="block text-xs font-semibold uppercase text-[var(--text-secondary)]">
                Your Name
              </label>
              <input
                id="c-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="c-phone" className="block text-xs font-semibold uppercase text-[var(--text-secondary)]">
                Phone Number
              </label>
              <input
                id="c-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="min-w-0">
            <label htmlFor="c-topic" className="block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Topic
            </label>
            <LuxurySelect
              id="c-topic"
              value={topic}
              onChange={setTopic}
              options={[
                { value: 'Live Rate Booking / Lock', label: 'Live Rate Booking / Lock' },
                { value: 'New Gold / Silver Jewellery', label: 'New Gold / Silver Jewellery' },
                { value: 'Old Jewellery Exchange Valuation', label: 'Old Jewellery Exchange Valuation' },
                { value: 'Silver Bank Peti / Bullion', label: 'Silver Bank Peti / Bullion' },
              ]}
            />
          </div>

          <div>
            <label htmlFor="c-msg" className="block text-xs font-semibold uppercase text-[var(--text-secondary)]">
              Message
            </label>
            <textarea
              id="c-msg"
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className={inputClass}
            />
          </div>

          <button
            type="submit"
            className="btn-royal-primary inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-3 text-xs font-bold tracking-wider uppercase"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Send via WhatsApp
          </button>
        </form>
      </div>
    </section>
  );
}
