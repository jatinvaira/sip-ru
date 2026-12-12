import { motion } from 'framer-motion';
import { ArrowUpRight, Github, Globe, Linkedin, Sparkles } from 'lucide-react';

export function PortfolioCard() {
  return (
    <section id="author" className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.45 }}
        className="relative overflow-hidden rounded-2xl border border-stone-300 bg-[#111318] p-6 text-stone-100 shadow-[0_24px_60px_-20px_rgba(17,19,24,0.28)] sm:p-9"
      >
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-blue-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-7 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Built &amp; Maintained by Jatin Vaira
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Explore More Systems &amp; Full-Stack Projects
            </h2>
            <p className="text-sm leading-relaxed text-stone-300 sm:text-base">
              Full Stack &amp; Systems Software Engineer building self-hosted infrastructure,
              Rust control planes, real-time VoIP telephony, and cross-platform apps. Visit{' '}
              <a
                href="https://folio.vaira.cc"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-emerald-300 underline decoration-emerald-500/40 underline-offset-4 hover:text-emerald-200"
              >
                folio.vaira.cc
              </a>{' '}
              for case studies, architecture write-ups, and contact info.
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
            <a
              href="https://folio.vaira.cc"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center justify-between gap-2.5 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-stone-950 transition hover:bg-emerald-400"
            >
              <span className="inline-flex items-center gap-2">
                <Globe className="h-4 w-4" />
                folio.vaira.cc
              </span>
              <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>

            <a
              href="https://github.com/jatinvaira"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-700 bg-stone-900 px-4 py-3 text-sm font-semibold text-white transition hover:border-stone-500 hover:bg-stone-800"
            >
              <Github className="h-4 w-4" />
              GitHub
              <ArrowUpRight className="h-3.5 w-3.5 text-stone-400" />
            </a>

            <a
              href="https://www.linkedin.com/in/jatinvaira"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-700 bg-stone-900 px-4 py-3 text-sm font-semibold text-white transition hover:border-stone-500 hover:bg-stone-800"
            >
              <Linkedin className="h-4 w-4 text-sky-400" />
              LinkedIn
              <ArrowUpRight className="h-3.5 w-3.5 text-stone-400" />
            </a>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
