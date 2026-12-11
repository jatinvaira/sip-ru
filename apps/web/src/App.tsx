import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  ExternalLink,
  KeyRound,
  Layers,
  Lock,
  PhoneCall,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { ARCHITECTURE_LAYERS } from './data/platformData';
import { TelephonyTopology } from './components/TelephonyTopology';
import { PolicySimulator } from './components/PolicySimulator';
import { PhoneShowcase } from './components/PhoneShowcase';
import { SetupSection } from './components/SetupSection';
import { ApiExplorer } from './components/ApiExplorer';
import { CodeBlock } from './components/CodeBlock';
import { PortfolioCard } from './components/PortfolioCard';

gsap.registerPlugin(ScrollTrigger);

const NAV_LINKS = [
  { href: '#architecture', label: 'Architecture' },
  { href: '#features', label: 'Features & Dialplan' },
  { href: '#policy', label: 'Policy Matrix' },
  { href: '#setup', label: 'Setup Guides' },
  { href: '#api', label: 'API' },
  { href: '#security', label: 'Security & CI' },
];

export function App() {
  const rootRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.1,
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
      gsap.from('.hero-stagger', {
        y: 26,
        opacity: 0,
        duration: 0.75,
        stagger: 0.09,
        ease: 'power3.out',
      });

      gsap.from('.arch-card', {
        y: 28,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '#architecture',
          start: 'top 78%',
          once: true,
        },
      });

      gsap.from('.sec-card', {
        y: 24,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: '#security',
          start: 'top 80%',
          once: true,
        },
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
    lenisRef.current?.scrollTo(selector, { offset: -76 });
  };

  return (
    <div ref={rootRef} className="min-h-screen bg-[#07090d] text-slate-100 relative">
      {/* Ambient background signal grid & glow */}
      <div className="fixed inset-0 signal-grid pointer-events-none opacity-60" />
      <div className="fixed top-[-15%] left-[10%] w-[520px] h-[520px] rounded-full bg-emerald-500/[0.06] blur-[120px] pointer-events-none" />
      <div className="fixed bottom-[-15%] right-[5%] w-[520px] h-[520px] rounded-full bg-sky-500/[0.06] blur-[120px] pointer-events-none" />

      {/* Top Navigation */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#07090d]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => scrollTo('#top')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <PhoneCall className="w-4 h-4" />
            </div>
            <div>
              <span className="font-display font-bold text-base tracking-tight text-white">
                Family SIP
              </span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-400 border border-white/10">
                Asterisk 20 · Rust · Flutter
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-medium text-slate-300">
            {NAV_LINKS.map((link) => (
              <button
                key={link.href}
                type="button"
                onClick={() => scrollTo(link.href)}
                className="hover:text-white transition-colors cursor-pointer"
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="https://github.com/jatinvaira/sip-ru"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] text-slate-200 transition-colors"
            >
              GitHub
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={() => scrollTo('#setup')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
            >
              Setup Stack
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10">
        {/* Hero */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="hero-stagger inline-flex items-center gap-2 px-3 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-xs font-mono">
                <ShieldCheck className="w-3.5 h-3.5" />
                LAN / WireGuard First · Self-Hosted Household Telephony
              </div>

              <h1 className="hero-stagger text-4xl sm:text-5xl lg:text-[3.4rem] font-bold text-white leading-[1.08]">
                Private Household VoIP.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 via-sky-400 to-amber-300">
                  Zero Cloud. Full Control.
                </span>
              </h1>

              <p className="hero-stagger text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                A complete open-source telephony stack uniting a{' '}
                <strong className="text-white font-semibold">Dockerized Asterisk 20 PBX</strong>, a{' '}
                <strong className="text-white font-semibold">Rust (Axum/SQLx) control plane</strong>,
                and a <strong className="text-white font-semibold">Flutter softphone</strong> powered
                by native Android Linphone and desktop <code className="text-emerald-300">sip_ua</code>.
              </p>

              <div className="hero-stagger flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => scrollTo('#setup')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
                >
                  Deploy &amp; Setup Guides
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTo('#policy')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold border border-white/15 bg-white/[0.04] hover:bg-white/[0.08] text-white transition-colors cursor-pointer"
                >
                  Try Policy Simulator
                </button>
              </div>

              <div className="hero-stagger grid grid-cols-3 gap-3 pt-2 max-w-lg">
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <div className="text-lg font-bold font-display text-white">5 Devices</div>
                  <div className="text-[11px] font-mono text-slate-400">Per Extension AOR</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <div className="text-lg font-bold font-display text-white">6 Modes</div>
                  <div className="text-[11px] font-mono text-slate-400">AMI AstDB Policy</div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <div className="text-lg font-bold font-display text-white">20+ APIs</div>
                  <div className="text-[11px] font-mono text-slate-400">REST + /api/v1/ws</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 hero-stagger space-y-4">
              <TelephonyTopology />
              <CodeBlock
                title="Quick Start (PBX + Control Plane)"
                code={`git clone https://github.com/jatinvaira/sip-ru.git && cd sip-ru/deploy/asterisk
cp .env.example .env && ./scripts/seed-extensions.sh && docker compose up -d`}
              />
            </div>
          </div>
        </section>

        {/* Architecture */}
        <section id="architecture" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/10">
          <div className="max-w-3xl mb-12">
            <span className="text-xs font-mono uppercase tracking-widest text-sky-400">
              System Architecture
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-white mt-2">
              Five Cleanly Decoupled Layers
            </h2>
            <p className="text-slate-400 text-sm sm:text-base mt-3 leading-relaxed">
              Media stays on Asterisk PJSIP/RTP, orchestration and Argon2 auth live in Rust{' '}
              <code className="text-sky-300">calld</code>, and mobile/desktop clients swap SIP engines
              cleanly behind <code className="text-emerald-300">SipController</code>.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {ARCHITECTURE_LAYERS.map((layer) => {
              const accentBadge =
                layer.accent === 'emerald'
                  ? 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10'
                  : layer.accent === 'cyan'
                    ? 'text-sky-300 border-sky-500/30 bg-sky-500/10'
                    : layer.accent === 'amber'
                      ? 'text-amber-300 border-amber-500/30 bg-amber-500/10'
                      : 'text-violet-300 border-violet-500/30 bg-violet-500/10';

              return (
                <article
                  key={layer.id}
                  className="arch-card glass-panel rounded-2xl p-6 flex flex-col justify-between hover:border-white/20 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full border ${accentBadge}`}>
                        {layer.tag}
                      </span>
                      <code className="text-[11px] text-slate-400">{layer.path}</code>
                    </div>
                    <h3 className="text-lg font-bold text-white mt-4">{layer.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                      {layer.summary}
                    </p>
                    <ul className="mt-4 space-y-2">
                      {layer.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-2 text-xs text-slate-300 leading-relaxed">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap gap-1.5">
                    {layer.tech.map((t) => (
                      <span
                        key={t}
                        className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-300"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}

            {/* Persistence Card */}
            <article className="arch-card glass-panel rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full border text-slate-200 border-white/20 bg-white/5">
                    Data &amp; Persistence
                  </span>
                  <Database className="w-4 h-4 text-sky-400" />
                </div>
                <h3 className="text-lg font-bold text-white mt-4">SQLite + Secure Storage</h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                  Zero external database servers required. State is cleanly split across three local
                  SQLite stores and encrypted device storage:
                </p>
                <ul className="mt-4 space-y-2 text-xs text-slate-300">
                  <li>
                    <code className="text-sky-300">calld.db</code> — users, 7-day sessions, extensions,
                    contacts, call_records, audit_events, recording_policy, house_settings
                  </li>
                  <li>
                    <code className="text-amber-300">realtime.sqlite3</code> — Asterisk Sorcery tables
                    (ps_aors, ps_auths, ps_endpoints, ps_contacts)
                  </li>
                  <li>
                    <code className="text-emerald-300">cdr.sqlite3</code> — Asterisk CDR table polled
                    every 120s for history backfill
                  </li>
                  <li>
                    <code className="text-violet-300">AccountStorage</code> — splits metadata from
                    secrets in flutter_secure_storage
                  </li>
                </ul>
              </div>
              <div className="mt-5 pt-4 border-t border-white/10 flex items-center gap-2 text-xs font-mono text-slate-400">
                <Layers className="w-3.5 h-3.5 text-emerald-400" />
                Encrypted backup/restore via OpenSSL AES-256-CBC
              </div>
            </article>
          </div>
        </section>

        {/* Features & Dialplan */}
        <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/10">
          <div className="max-w-3xl mb-10">
            <span className="text-xs font-mono uppercase tracking-widest text-emerald-400">
              Softphone &amp; Dialplan Capabilities
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-white mt-2">
              Every Feature Inside the App &amp; PBX
            </h2>
          </div>
          <PhoneShowcase />
        </section>

        {/* Interactive Policy Matrix */}
        <section id="policy" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/10">
          <PolicySimulator />
        </section>

        {/* Setup Guides */}
        <section id="setup" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/10">
          <SetupSection />
        </section>

        {/* API Reference */}
        <section id="api" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/10">
          <ApiExplorer />
        </section>

        {/* Security & Testing */}
        <section id="security" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 border-t border-white/10">
          <div className="max-w-3xl mb-10">
            <span className="text-xs font-mono uppercase tracking-widest text-rose-400">
              Hardening &amp; Verification
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-white mt-2">
              Defense-in-Depth &amp; Automated CI
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="sec-card glass-panel rounded-2xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-300">
                <Lock className="w-4 h-4" />
              </div>
              <h3 className="text-lg font-bold text-white">Network &amp; Bind Isolation</h3>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <li>• ARI (:8088) and AMI (:5038) remain private on Docker <code className="text-slate-200">sip_internal</code>.</li>
                <li>• <code className="text-slate-200">calld</code> refuses non-loopback binds if default placeholder secrets are active.</li>
                <li>• Configurable <code className="text-slate-200">CORS_ALLOWED_ORIGINS</code> and graceful SIGINT/SIGTERM drain.</li>
              </ul>
            </div>

            <div className="sec-card glass-panel rounded-2xl p-6 space-y-3">
              <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300">
                <KeyRound className="w-4 h-4" />
              </div>
              <h3 className="text-lg font-bold text-white">Auth, Policy &amp; Android Safety</h3>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <li>• Argon2 password hashing + 7-day revocable Bearer tokens + login rate limiting (&gt;10 fails/min).</li>
                <li>• Toll-fraud guard restricts transfers &amp; forwards to <code className="text-slate-200">1XXX</code>, <code className="text-slate-200">8000</code>, <code className="text-slate-200">9000</code>, <code className="text-slate-200">*97</code>.</li>
                <li>• Release Android builds enforce HTTPS (<code className="text-slate-200">network_security_config.xml</code>) and disable native debug logs.</li>
              </ul>
            </div>

            <div className="sec-card glass-panel rounded-2xl p-6 space-y-4">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
                <Terminal className="w-4 h-4" />
              </div>
              <h3 className="text-lg font-bold text-white">CI Verification Commands</h3>
              <CodeBlock
                title="GitHub Actions (.github/workflows/ci.yml)"
                code={`cd services/calld && cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
cd ../../packages/sip_controller && flutter analyze && flutter test
cd ../../apps/phone && flutter analyze && flutter test`}
              />
            </div>
          </div>
        </section>

        <PortfolioCard />
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-[#05070b]/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <div>
            <div className="font-display font-semibold text-white">Family SIP Platform</div>
            <div className="mt-1">
              Built by Jatin Vaira · MIT License · Native Android Linphone plugin retains upstream MIT license.
            </div>
          </div>
          <div className="flex flex-wrap gap-4 font-mono">
            <a
              href="https://folio.vaira.cc"
              target="_blank"
              rel="noreferrer"
              className="text-emerald-300 hover:text-emerald-200 transition-colors"
            >
              folio.vaira.cc
            </a>
            <a
              href="https://github.com/jatinvaira"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
            >
              GitHub
            </a>
            <a
              href="https://www.linkedin.com/in/jatinvaira"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
            >
              LinkedIn
            </a>
            <a
              href="https://github.com/jatinvaira/sip-ru"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
            >
              Repo
            </a>
            <a
              href="https://github.com/jatinvaira/sip-ru/blob/main/docs/API.md"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
            >
              docs/API.md
            </a>
            <a
              href="https://github.com/jatinvaira/sip-ru/blob/main/docs/DUAL_PROFILE.md"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
            >
              docs/DUAL_PROFILE.md
            </a>
            <a
              href="https://github.com/jatinvaira/sip-ru/blob/main/SECURITY.md"
              target="_blank"
              rel="noreferrer"
              className="hover:text-white transition-colors"
            >
              SECURITY.md
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
