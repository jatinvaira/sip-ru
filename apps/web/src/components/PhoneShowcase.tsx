import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, PhoneCall, Smartphone } from 'lucide-react';
import { DIALPLAN_CODES, PHONE_FEATURE_TABS } from '../data/platformData';

export function PhoneShowcase() {
  const [tabId, setTabId] = useState(PHONE_FEATURE_TABS[0].id);
  const current = PHONE_FEATURE_TABS.find((t) => t.id === tabId) ?? PHONE_FEATURE_TABS[0];

  return (
    <div className="space-y-10">
      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap gap-2 pb-6 border-b border-white/10">
          {PHONE_FEATURE_TABS.map((tab) => {
            const active = tab.id === tabId;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTabId(tab.id)}
                className={`relative px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200 bg-white/[0.03]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="phone-feature-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-emerald-500/15 border border-emerald-500/40"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
            className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
          >
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-mono px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-emerald-300">
                <Smartphone className="w-3.5 h-3.5" />
                {current.screen}
              </div>
              <h3 className="text-2xl sm:text-3xl font-bold text-white">{current.title}</h3>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed">
                {current.description}
              </p>
              <ul className="space-y-2.5 pt-2">
                {current.highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5">
              <div className="mx-auto max-w-sm rounded-[2rem] border border-white/15 bg-[#05070b] p-4 shadow-2xl shadow-black/70">
                <div className="w-20 h-1.5 rounded-full bg-white/10 mx-auto mb-4" />
                <div className="rounded-2xl bg-gradient-to-b from-emerald-500/10 via-slate-900/80 to-[#07090d] border border-white/10 p-5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>Family SIP</span>
                    <span className="text-emerald-400">● Registered</span>
                  </div>
                  <div className="mt-5 text-center">
                    <div className="w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center mx-auto text-emerald-300 font-display font-bold text-lg">
                      <PhoneCall className="w-6 h-6" />
                    </div>
                    <div className="mt-3 text-lg font-bold text-white">{current.previewTitle}</div>
                    <div className="text-xs font-mono text-slate-400 mt-0.5">{current.previewSubtitle}</div>
                  </div>
                  <div className="mt-5 space-y-2">
                    {current.previewItems.map((row) => (
                      <div
                        key={row.label}
                        className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <span className="text-[11px] font-mono text-slate-400">{row.label}</span>
                        <span
                          className={`text-xs font-mono text-right ${
                            row.tone === 'emerald'
                              ? 'text-emerald-300'
                              : row.tone === 'amber'
                                ? 'text-amber-300'
                                : row.tone === 'cyan'
                                  ? 'text-sky-300'
                                  : 'text-slate-200'
                          }`}
                        >
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-emerald-400">
              Asterisk [internal] Dialplan
            </span>
            <h3 className="text-xl sm:text-2xl font-bold text-white mt-1">
              Built-in Extension &amp; Service Codes
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-400">
            deploy/asterisk/asterisk/etc/extensions.conf
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DIALPLAN_CODES.map((entry) => (
            <div
              key={entry.code}
              className="rounded-xl border border-white/10 bg-white/[0.02] p-4 hover:border-emerald-500/30 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-mono font-semibold text-emerald-300 px-2.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
                  {entry.code}
                </span>
                <span className="text-[11px] font-mono text-slate-400 truncate">{entry.app}</span>
              </div>
              <div className="text-sm font-semibold text-white mt-3">{entry.name}</div>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{entry.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
