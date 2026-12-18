import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useRef, useState } from 'react';
import { AboutPage } from './components/AboutPage.tsx';
import { AdminPanel } from './components/AdminPanel.tsx';
import { ContactPage } from './components/ContactPage.tsx';
import { Footer } from './components/Footer.tsx';
import { HeroShowcase } from './components/HeroShowcase.tsx';
import { JewelleryCalculators } from './components/JewelleryCalculators.tsx';
import { LiveRateBoard } from './components/LiveRateBoard.tsx';
import { LogoPreloader } from './components/LogoPreloader.tsx';
import { Navbar } from './components/Navbar.tsx';
import { ShareableRateCard } from './components/ShareableRateCard.tsx';
import { ShowroomVisit } from './components/ShowroomVisit.tsx';
import { useLiveRates } from './hooks/useLiveRates.ts';
import { useTheme } from './hooks/useTheme.ts';
import type { RateItemId, ShopDetails } from './types.ts';

gsap.registerPlugin(ScrollTrigger);

export function App() {
  const [currentPath, setCurrentPath] = useState(() => window.location.pathname);
  const [shop, setShop] = useState<ShopDetails | null>(null);
  const [activeMetal, setActiveMetal] = useState<RateItemId>('GOLD_24K_995');
  const [selectedCalcMetal, setSelectedCalcMetal] = useState<RateItemId>('GOLD_22K');
  const { theme, toggleTheme } = useTheme();
  const { data: liveRates, history, status, tickKey, errorMessage } = useLiveRates();
  const rootRef = useRef<HTMLDivElement | null>(null);
  // Tracks whether initial preloader finished so navigating back to "/" is instant
  const introDoneRef = useRef(false);

  useEffect(() => {
    const onPopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    fetch('/api/shop')
      .then(async (res) => (res.ok ? ((await res.json()) as ShopDetails) : null))
      .then((details) => {
        if (details) setShop(details);
      })
      .catch(() => {
        // Fallback defaults render seamlessly
      });
  }, []);

  const isAdminRoute = currentPath.startsWith('/admin');
  const isLiveRoute = currentPath.startsWith('/live');
  const isAboutRoute = currentPath.startsWith('/about');
  const isContactRoute = currentPath.startsWith('/contact');
  const isHomeRoute = !isAdminRoute && !isLiveRoute && !isAboutRoute && !isContactRoute;

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !isHomeRoute) return;

    const delay = introDoneRef.current ? 0 : 1.98;

    const ctx = gsap.context(() => {
      const headers = gsap.utils.toArray<HTMLElement>('header');
      if (!introDoneRef.current && headers.length > 0) {
        gsap.from(headers, {
          y: -14,
          opacity: 0,
          duration: 0.6,
          delay,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }

      const heroStaggers = gsap.utils.toArray<HTMLElement>('.hero-stagger');
      if (heroStaggers.length > 0) {
        gsap.from(heroStaggers, {
          y: 22,
          opacity: 0,
          duration: introDoneRef.current ? 0.38 : 0.78,
          stagger: introDoneRef.current ? 0.05 : 0.1,
          delay: introDoneRef.current ? 0 : delay + 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }

      const heroCards = gsap.utils.toArray<HTMLElement>('.hero-arch');
      if (heroCards.length > 0) {
        gsap.from(heroCards, {
          scale: 0.96,
          y: 24,
          opacity: 0,
          duration: introDoneRef.current ? 0.42 : 0.88,
          delay: introDoneRef.current ? 0.04 : delay + 0.14,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });
      }

      const sections = gsap.utils.toArray<HTMLElement>('main > section');
      sections.forEach((sec) => {
        gsap.from(sec, {
          y: 10,
          duration: 0.45,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: sec,
            start: 'top 90%',
            once: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, [isHomeRoute]);

  const navigate = (path: string) => {
    introDoneRef.current = true;
    if (path !== window.location.pathname) {
      window.history.pushState({}, '', path);
      setCurrentPath(path);
      window.scrollTo({ top: 0 });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenLivePage = (focusId?: RateItemId) => {
    if (focusId) setActiveMetal(focusId);
    navigate('/live');
  };

  const handleJumpSection = (hash: string) => {
    if (!isHomeRoute) {
      introDoneRef.current = true;
      window.history.pushState({}, '', '/');
      setCurrentPath('/');
      setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectMetalForCalc = (id: RateItemId) => {
    setSelectedCalcMetal(id);
    handleJumpSection('calculators');
  };

  return (
    <div ref={rootRef} className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)]">
      <LogoPreloader
        theme={theme}
        ready={Boolean(liveRates)}
        onFinish={() => {
          introDoneRef.current = true;
        }}
      />

      <Navbar
        shop={shop}
        theme={theme}
        onToggleTheme={toggleTheme}
        currentPath={currentPath}
        onNavigate={navigate}
      />

      {/* Seamless unified top canvas so Navbar + every top-level view share the exact same luxury theme background */}
      <div
        className="flex min-h-[100svh] flex-col pt-[76px] sm:pt-[86px]"
        style={{
          background: 'var(--bg-hero-gradient)',
        }}
      >
        {isHomeRoute ? (
          <HeroShowcase
            data={liveRates}
            status={status}
            tickKey={tickKey}
            onOpenLivePage={handleOpenLivePage}
          />
        ) : (
          <main className="flex flex-1 flex-col">
            {isAdminRoute ? (
              <AdminPanel />
            ) : isLiveRoute ? (
              <LiveRateBoard
                data={liveRates}
                history={history}
                status={status}
                tickKey={tickKey}
                errorMessage={errorMessage}
                activeMetal={activeMetal}
                onChangeActiveMetal={setActiveMetal}
                onSelectMetalForCalc={handleSelectMetalForCalc}
              />
            ) : isAboutRoute ? (
              <AboutPage shop={shop} onNavigate={navigate} />
            ) : (
              <ContactPage shop={shop} />
            )}
          </main>
        )}
      </div>

      {isHomeRoute && (
        <main>
          <JewelleryCalculators
            rates={liveRates}
            shop={shop}
            selectedMetal={selectedCalcMetal}
            onChangeSelectedMetal={setSelectedCalcMetal}
          />
          <ShareableRateCard rates={liveRates} shop={shop} theme={theme} />
          <ShowroomVisit shop={shop} />
        </main>
      )}

      <Footer shop={shop} onNavigate={navigate} onJumpSection={handleJumpSection} />
    </div>
  );
}

export default App;
