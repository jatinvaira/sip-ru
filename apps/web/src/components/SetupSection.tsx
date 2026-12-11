import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, SlidersHorizontal, Wrench } from 'lucide-react';
import { ASTERISK_ENV_VARS, CALLD_ENV_VARS, SETUP_GUIDES } from '../data/platformData';
import { CodeBlock } from './CodeBlock';

export function SetupSection() {
  const [guideId, setGuideId] = useState(SETUP_GUIDES[0].id);
  const [envTab, setEnvTab] = useState<'calld' | 'asterisk'>('calld');

  const activeGuide = SETUP_GUIDES.find((g) => g.id === guideId) ?? SETUP_GUIDES[0];
  const envRows = envTab === 'calld' ? CALLD_ENV_VARS : ASTERISK_ENV_VARS;

  return (
    <div className="space-y-10">
      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-sky-400">
              All Setup Paths
            </span>
            <h3 className="text-2xl sm:text-3xl font-bold text-white mt-1">
              End-to-End Deployment &amp; Client Instructions
            </h3>
            <p className="text-sm text-slate-400 mt-1">
              Pick a deployment target below for exact prerequisites, configuration files, and runnable commands.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mt-6">
          {SETUP_GUIDES.map((g) => {
            const active = g.id === guideId;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGuideId(g.id)}
                className={`relative px-3.5 py-2 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200 bg-white/[0.03]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="setup-guide-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-sky-500/15 border border-sky-500/40"
                  />
                )}
                <span className="relative z-10">{g.label}</span>
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeGuide.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="mt-6 space-y-6"
          >
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-mono text-sky-300">
                  <Wrench className="w-3.5 h-3.5" />
                  {activeGuide.badge}
                </div>
                <p className="text-sm sm:text-base font-medium text-white mt-1">{activeGuide.subtitle}</p>
              </div>
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Prerequisites
                </div>
                <ul className="space-y-1">
                  {activeGuide.prerequisites.map((req) => (
                    <li key={req} className="flex items-center gap-2 text-xs text-slate-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="space-y-5">
              {activeGuide.steps.map((step, i) => (
                <div
                  key={step.title}
                  className="rounded-xl border border-white/10 bg-white/[0.015] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 text-xs font-mono flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <div>
                      <h4 className="text-base font-semibold text-white">{step.title}</h4>
                      <p className="text-xs sm:text-sm text-slate-400 mt-1">{step.note}</p>
                    </div>
                  </div>
                  <CodeBlock code={step.command} title={`Step ${i + 1}`} />
                </div>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="text-xl font-bold text-white">Environment Configuration Reference</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Every environment variable supported by calld and the Asterisk Docker Compose stack.
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-white/10 bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => setEnvTab('calld')}
              className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                envTab === 'calld' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              services/calld/.env
            </button>
            <button
              type="button"
              onClick={() => setEnvTab('asterisk')}
              className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                envTab === 'asterisk' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              deploy/asterisk/.env
            </button>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto scrollbar-thin">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 font-mono text-xs">
                <th className="py-3 pr-4">Variable</th>
                <th className="py-3 pr-4">Default</th>
                <th className="py-3">Behavior</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {envRows.map((row) => (
                <tr key={row.name} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-4 font-mono text-emerald-300 whitespace-nowrap">{row.name}</td>
                  <td className="py-3 pr-4 font-mono text-amber-300 whitespace-nowrap">{row.defaultVal}</td>
                  <td className="py-3 text-slate-300">{row.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
