import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, SlidersHorizontal, Wrench } from 'lucide-react';
import { useState } from 'react';
import { ASTERISK_ENV_VARS, CALLD_ENV_VARS, SETUP_GUIDES } from '../data/platformData';
import { CodeBlock } from './CodeBlock';

export function SetupSection() {
  const [guideId, setGuideId] = useState(SETUP_GUIDES[0].id);
  const [envTab, setEnvTab] = useState<'calld' | 'asterisk'>('calld');

  const activeGuide = SETUP_GUIDES.find((g) => g.id === guideId) ?? SETUP_GUIDES[0];
  const envRows = envTab === 'calld' ? CALLD_ENV_VARS : ASTERISK_ENV_VARS;

  return (
    <section id="setup" className="border-t border-stone-200 bg-white py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-10 flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-700">
              Setup Guide
            </span>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#111318] sm:text-4xl">
              Full instructions for every deployment path.
            </h2>
          </div>
          <p className="max-w-sm text-sm text-stone-600">
            Choose your target below—from the Docker Compose LAN PBX to Android USB builds and WireGuard + TLS remote access.
          </p>
        </div>

        {/* Guide Selector Tabs */}
        <div className="mb-8 flex flex-wrap gap-1.5 rounded-xl border border-stone-200 bg-stone-50 p-1.5">
          {SETUP_GUIDES.map((g) => {
            const active = g.id === guideId;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGuideId(g.id)}
                className={`relative rounded-lg px-3.5 py-2 font-mono text-xs font-semibold transition cursor-pointer ${
                  active ? 'text-white' : 'text-stone-600 hover:text-[#111318]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="anyspace-setup-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#111318]"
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
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-[#faf9f6] p-5 sm:flex-row sm:items-center sm:p-6">
              <div>
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-700">
                  <Wrench className="h-3.5 w-3.5" />
                  {activeGuide.badge}
                </span>
                <p className="mt-1 text-base font-bold text-[#111318]">{activeGuide.subtitle}</p>
              </div>
              <ul className="space-y-1">
                {activeGuide.prerequisites.map((req) => (
                  <li key={req} className="flex items-center gap-2 text-xs text-stone-600">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-5">
              {activeGuide.steps.map((step, i) => (
                <div
                  key={step.title}
                  className="min-w-0 rounded-2xl border border-stone-200 bg-[#faf9f6] p-5 sm:p-6"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#111318] font-mono text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-[#111318]">{step.title}</h3>
                      <p className="mt-1 text-sm text-stone-600">{step.note}</p>
                    </div>
                  </div>
                  <CodeBlock code={step.command} />
                </div>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Env Reference */}
        <div className="mt-12 rounded-2xl border border-stone-200 bg-[#faf9f6] p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="h-5 w-5 text-emerald-700" />
              <div>
                <h3 className="text-lg font-bold text-[#111318]">
                  Environment Configuration Reference
                </h3>
                <p className="text-xs text-stone-600">
                  All variables supported in <code className="font-mono">services/calld/.env</code> and{' '}
                  <code className="font-mono">deploy/asterisk/.env</code>.
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setEnvTab('calld')}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition cursor-pointer ${
                  envTab === 'calld' ? 'bg-[#111318] text-white' : 'text-stone-600 hover:text-[#111318]'
                }`}
              >
                services/calld/.env
              </button>
              <button
                type="button"
                onClick={() => setEnvTab('asterisk')}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition cursor-pointer ${
                  envTab === 'asterisk'
                    ? 'bg-[#111318] text-white'
                    : 'text-stone-600 hover:text-[#111318]'
                }`}
              >
                deploy/asterisk/.env
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto scrollbar-thin">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-stone-200 font-mono text-xs text-stone-500">
                  <th className="py-3 pr-4">Variable</th>
                  <th className="py-3 pr-4">Default</th>
                  <th className="py-3">Behavior</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200/70">
                {envRows.map((row) => (
                  <tr key={row.name} className="hover:bg-white/80">
                    <td className="whitespace-nowrap py-3 pr-4 font-mono font-semibold text-emerald-800">
                      {row.name}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 font-mono text-stone-700">
                      {row.defaultVal}
                    </td>
                    <td className="py-3 text-stone-600">{row.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
