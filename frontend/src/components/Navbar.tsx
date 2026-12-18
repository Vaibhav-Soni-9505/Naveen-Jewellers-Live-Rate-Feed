import { MapPin, Moon, ShieldCheck, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../hooks/useTheme.ts';
import type { ShopDetails } from '../types.ts';

interface NavbarProps {
  shop: ShopDetails | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  currentPath: string;
  onNavigate: (path: string) => void;
}

/**
 * Minimal 2-line asymmetrical menu trigger inspired by the Sapphire Dribbble shot.
 */
function SapphireMenuIcon() {
  return (
    <svg width="24" height="14" viewBox="0 0 24 14" fill="none" aria-hidden="true">
      <line
        x1="0"
        y1="2.5"
        x2="24"
        y2="2.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <line
        x1="8"
        y1="11.5"
        x2="24"
        y2="11.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Navbar({
  shop,
  theme,
  onToggleTheme,
  currentPath,
  onNavigate,
}: NavbarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeHomeSection, setActiveHomeSection] = useState<'hero' | 'calculators' | 'rate-card'>('hero');
  const scrollLockUntilRef = useRef(0);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const isAdmin = currentPath.startsWith('/admin');
  const isLive = currentPath.startsWith('/live');
  const isAbout = currentPath.startsWith('/about');
  const isContact = currentPath.startsWith('/contact');
  const isHome = !isAdmin && !isLive && !isAbout && !isContact;

  useEffect(() => {
    const syncScrollState = () => {
      setScrolled(window.scrollY > 24);
      if (!isHome) return;
      if (Date.now() < scrollLockUntilRef.current) return;

      const cardEl = document.getElementById('rate-card');
      const calcEl = document.getElementById('calculators');
      const threshold = 260;

      if (cardEl && cardEl.getBoundingClientRect().top <= threshold) {
        setActiveHomeSection('rate-card');
      } else if (calcEl && calcEl.getBoundingClientRect().top <= threshold) {
        setActiveHomeSection('calculators');
      } else {
        setActiveHomeSection('hero');
      }
    };

    syncScrollState();
    window.addEventListener('scroll', syncScrollState, { passive: true });
    return () => window.removeEventListener('scroll', syncScrollState);
  }, [isHome]);

  // Esc key, inert closed state, focus restoration & body scroll lock for mobile drawer
  useEffect(() => {
    if (drawerRef.current) {
      drawerRef.current.inert = !drawerOpen;
    }
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
        menuTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const goTo = (path: string) => {
    setDrawerOpen(false);
    if (path === '/') {
      scrollLockUntilRef.current = Date.now() + 750;
      setActiveHomeSection('hero');
    }
    onNavigate(path);
  };

  const handleAnchor = (hash: 'calculators' | 'rate-card') => {
    setDrawerOpen(false);
    scrollLockUntilRef.current = Date.now() + 850;
    setActiveHomeSection(hash);
    if (!isHome) {
      onNavigate('/');
      setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const navBtnClass = (active: boolean) =>
    `relative cursor-pointer whitespace-nowrap py-1.5 text-[13px] xl:text-sm font-semibold tracking-wide uppercase transition-colors duration-200 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-full after:origin-left after:bg-[var(--gold-bright)] after:transition-transform after:duration-300 ${
      active
        ? 'text-[var(--text-primary)] after:scale-x-100'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] after:scale-x-0 hover:after:scale-x-100'
    }`;

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'border-b border-[var(--border-subtle)] backdrop-blur-xl shadow-md'
            : 'border-b border-transparent bg-transparent'
        }`}
        style={{
          backgroundColor: scrolled ? 'var(--nav-scrolled-bg)' : 'transparent',
        }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              goTo('/');
            }}
            className="group flex shrink-0 cursor-pointer items-center"
          >
            <img
              src="/brand/logo-brand-compact.png"
              alt="Naveen Jewellers Since 2000"
              className="nj-brand-logo h-12 w-auto object-contain transition-transform duration-300 group-hover:scale-105 sm:h-14"
            />
          </a>

          <nav aria-label="Primary navigation" className="hidden items-center gap-5 xl:gap-6 lg:flex">
            <button
              type="button"
              onClick={() => goTo('/')}
              className={navBtnClass(isHome && activeHomeSection === 'hero')}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleAnchor('calculators')}
              className={navBtnClass(isHome && activeHomeSection === 'calculators')}
            >
              Calculators
            </button>
            <button type="button" onClick={() => goTo('/live')} className={navBtnClass(isLive)}>
              Live Rates
            </button>
            <button
              type="button"
              onClick={() => handleAnchor('rate-card')}
              className={navBtnClass(isHome && activeHomeSection === 'rate-card')}
            >
              Share Rate Card
            </button>
            <button type="button" onClick={() => goTo('/about')} className={navBtnClass(isAbout)}>
              About Us
            </button>
            <button
              type="button"
              onClick={() => goTo('/contact')}
              className={navBtnClass(isContact)}
            >
              Contact
            </button>
          </nav>

          <div className="hidden shrink-0 items-center gap-2.5 lg:flex">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark' ? 'Switch to Warm Champagne theme' : 'Switch to Sapphire Dark theme'
              }
              title={theme === 'dark' ? 'Switch to Warm Champagne' : 'Switch to Sapphire Dark'}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[var(--border-gold)] bg-[var(--bg-chrome)]/90 text-[var(--gold-bright)] transition-colors hover:border-[var(--gold-bright)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => goTo(isAdmin ? '/' : '/admin')}
              className="btn-royal-secondary inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--gold-primary)]" aria-hidden="true" />
              {isAdmin ? 'Home' : 'Admin'}
            </button>

            <a
              href={shop?.googleMapsUrl ?? '#visit'}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-royal-primary inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-5 py-2.5 text-xs font-semibold tracking-wide"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Directions
            </a>
          </div>

          {/* Mobile Controls: Theme Toggle + Sapphire 2-Line Menu Icon */}
          <div className="flex items-center gap-2.5 lg:hidden">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-gold)] bg-[var(--bg-chrome)]/90 text-[var(--gold-bright)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              ref={menuTriggerRef}
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              aria-label="Open navigation menu"
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-gold)] bg-[var(--bg-chrome)]/90 text-[var(--text-primary)]"
            >
              <SapphireMenuIcon />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Side Slide-In Navigation Drawer */}
      <div
        ref={drawerRef}
        id="mobile-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-hidden={!drawerOpen}
        aria-label="Mobile navigation drawer"
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-300 ${
          drawerOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        {/* Backdrop */}
        <div
          onClick={() => setDrawerOpen(false)}
          className="absolute inset-0 bg-black/55 backdrop-blur-xs"
          aria-hidden="true"
        />

        {/* Drawer Panel from Right */}
        <aside
          className={`absolute inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col justify-between border-l border-[var(--border-gold)] bg-[var(--bg-chrome)] p-6 shadow-2xl transition-transform duration-300 ease-out sm:w-80 ${
            drawerOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div>
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
              <img
                src="/brand/logo-brand-compact.png"
                alt="Naveen Jewellers"
                className="nj-brand-logo h-11 w-auto object-contain"
              />
              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  menuTriggerRef.current?.focus();
                }}
                aria-label="Close navigation menu"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav aria-label="Mobile menu links" className="mt-6 flex flex-col gap-1.5">
              {[
                {
                  label: 'Home',
                  action: () => goTo('/'),
                  active: isHome && activeHomeSection === 'hero',
                },
                {
                  label: 'Calculators',
                  action: () => handleAnchor('calculators'),
                  active: isHome && activeHomeSection === 'calculators',
                },
                { label: 'Live Rates', action: () => goTo('/live'), active: isLive },
                {
                  label: 'Share Rate Card',
                  action: () => handleAnchor('rate-card'),
                  active: isHome && activeHomeSection === 'rate-card',
                },
                { label: 'About Us', action: () => goTo('/about'), active: isAbout },
                { label: 'Contact', action: () => goTo('/contact'), active: isContact },
              ].map((link) => (
                <button
                  key={link.label}
                  type="button"
                  onClick={link.action}
                  className={`cursor-pointer rounded-xl px-4 py-3 text-left text-[15px] font-semibold transition-colors ${
                    link.active
                      ? 'bg-[var(--gold-soft-bg)] text-[var(--gold-bright)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {link.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
            <button
              type="button"
              onClick={() => goTo(isAdmin ? '/' : '/admin')}
              className="btn-royal-secondary flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-semibold"
            >
              <ShieldCheck className="h-4 w-4 text-[var(--gold-primary)]" aria-hidden="true" />
              {isAdmin ? 'Back to Home' : 'Admin Desk'}
            </button>
            <a
              href={shop?.googleMapsUrl ?? '#visit'}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-royal-primary flex w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-3 text-xs font-semibold"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Get Directions
            </a>
          </div>
        </aside>
      </div>
    </>
  );
}
