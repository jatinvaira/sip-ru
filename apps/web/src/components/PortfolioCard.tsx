import { motion } from 'framer-motion';
import { ArrowUpRight, Github, Globe, Linkedin, Sparkles } from 'lucide-react';

export function PortfolioCard() {
  return (
    <section
      id="author"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20"
    >
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.5 }}
        className="glass-panel rounded-2xl p-6 sm:p-8 relative overflow-hidden border border-white/10"
      >
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-sky-500/30 bg-sky-500/10 text-sky-300 text-xs font-mono">
              <Sparkles className="w-3.5 h-3.5" />
              Built &amp; Maintained by Jatin Vaira
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Explore More Systems &amp; Full-Stack Work
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Full Stack &amp; Systems Software Engineer building self-hosted infrastructure,
              Rust control planes, real-time telephony, and cross-platform mobile apps. Visit{' '}
              <a
                href="https://folio.vaira.cc"
                target="_blank"
                rel="noreferrer"
                className="text-emerald-300 hover:text-emerald-200 underline decoration-emerald-500/40 underline-offset-4 font-mono"
              >
                folio.vaira.cc
              </a>{' '}
              for full project case studies, architecture breakdowns, and contact details.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-3 shrink-0">
            <a
              href="https://folio.vaira.cc"
              target="_blank"
              rel="noreferrer"
              className="group inline-flex items-center justify-between gap-3 px-5 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 text-slate-950 font-semibold text-sm hover:opacity-95 transition-all shadow-lg shadow-emerald-500/15"
            >
              <span className="inline-flex items-center gap-2">
                <Globe className="w-4 h-4" />
                folio.vaira.cc
              </span>
              <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </a>

            <a
              href="https://github.com/jatinvaira"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] text-white text-sm font-medium transition-colors"
            >
              <Github className="w-4 h-4 text-slate-200" />
              <span>GitHub</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </a>

            <a
              href="https://www.linkedin.com/in/jatinvaira"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/[0.09] text-white text-sm font-medium transition-colors"
            >
              <Linkedin className="w-4 h-4 text-sky-400" />
              <span>LinkedIn</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
            </a>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
