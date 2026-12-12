import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { SoftphoneMockup } from './components/SoftphoneMockup';
import { BentoFeatures } from './components/BentoFeatures';
import { ArchitectureSection } from './components/ArchitectureSection';
import { SystemDiagrams } from './components/SystemDiagrams';
import { SetupSection } from './components/SetupSection';
import { ApiExplorer } from './components/ApiExplorer';
import { DownloadSection } from './components/DownloadSection';
import { PortfolioCard } from './components/PortfolioCard';
import { Footer } from './components/Footer';

gsap.registerPlugin(ScrollTrigger);

const GITHUB_URL = 'https://github.com/jatinvaira/sip-ru';

export function App() {
  const rootRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      gsap.from('.hero-reveal', {
        y: 22,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: 'power3.out',
      });
    }, rootRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollTo = (selector: string) => {
    lenisRef.current?.scrollTo(selector, { offset: -64 });
  };

  return (
    <div id="top" ref={rootRef} className="min-h-screen overflow-x-clip bg-[#faf9f6] text-[#111318]">
      <Navbar onNavigate={scrollTo} />

      {/* Hero (Anyspace-inspired editorial dot-matrix + interactive mockup) */}
      <section className="relative overflow-hidden bg-dot-matrix pb-20 pt-14 sm:pb-24 sm:pt-20">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hero-reveal mx-auto inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-3.5 py-1 text-xs font-semibold text-stone-700 shadow-xs transition hover:border-emerald-500 hover:text-emerald-800"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            Open Source on GitHub · Android &amp; Linux · Self-Hosted VoIP
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>

          <h1 className="hero-reveal mx-auto mt-7 max-w-4xl text-4xl font-extrabold tracking-[-0.03em] text-[#111318] sm:text-6xl sm:leading-[1.06]">
            Turn any home server into a{' '}
            <span className="text-emerald-600">private household phone network.</span>
          </h1>

          <p className="hero-reveal mx-auto mt-6 max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
            Family SIP pairs a Dockerized Asterisk 20 PBX, a Rust (Axum/SQLx) control plane,
            and a Flutter softphone—with zero-touch SIP provisioning, AMI-enforced house modes,
            and WireGuard-ready remote access.
          </p>

          <div className="hero-reveal mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => scrollTo('#setup')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#111318] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-600 cursor-pointer"
            >
              Quick Setup Guide
              <ArrowRight className="h-4 w-4" />
            </button>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-6 py-3 text-sm font-semibold text-[#111318] transition hover:border-stone-400 hover:bg-stone-50"
            >
              View on GitHub
              <ArrowUpRight className="h-4 w-4 text-emerald-600" />
            </a>
          </div>

          {/* Supported stack bar */}
          <div className="hero-reveal mt-10 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2 text-xs font-medium text-stone-500">
            <span>Built with:</span>
            {[
              'Asterisk 20',
              'Rust Axum',
              'SQLite Sorcery',
              'Flutter 3.47',
              'Linphone SDK',
              'sip_ua',
              'WireGuard + TLS',
            ].map((stack) => (
              <span
                key={stack}
                className="rounded-md border border-stone-200 bg-white px-2.5 py-0.5 font-mono text-[11px] text-stone-700"
              >
                {stack}
              </span>
            ))}
          </div>

          <SoftphoneMockup />
        </div>
      </section>

      <BentoFeatures />
      <ArchitectureSection />
      <SystemDiagrams />
      <SetupSection />
      <DownloadSection />
      <ApiExplorer />
      <PortfolioCard />
      <Footer />
    </div>
  );
}

export default App;
