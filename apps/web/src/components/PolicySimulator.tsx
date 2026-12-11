import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldAlert, Terminal, Users } from 'lucide-react';
import { HOUSE_MODES } from '../data/platformData';

export function PolicySimulator() {
  const [selectedId, setSelectedId] = useState<(typeof HOUSE_MODES)[number]['id']>('bedtime');
  const active = HOUSE_MODES.find((m) => m.id === selectedId) ?? HOUSE_MODES[0];

  return (
    <div className="glass-panel rounded-2xl p-6 sm:p-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-amber-400">
            Interactive Policy Matrix
          </span>
          <h3 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Household Modes × Role Enforcement
          </h3>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Switching a house mode updates extension DND/forwarding in SQLite, syncs Asterisk AstDB over AMI, broadcasts{' '}
            <code className="text-sky-300">house_mode</code> over WebSocket, and enforces rules per call in{' '}
            <code className="text-amber-300">[internal]</code>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {HOUSE_MODES.map((mode) => {
            const isSelected = mode.id === selectedId;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSelectedId(mode.id)}
                className={`relative px-3.5 py-2 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                  isSelected ? 'text-white' : 'text-slate-400 hover:text-slate-200 bg-white/[0.03]'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="house-mode-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-white/10 border border-white/20"
                  />
                )}
                <span className="relative z-10">{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={active.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22 }}
          className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-5"
        >
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-slate-400">ROLE: PARENT</span>
                <Users className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-sm font-medium text-white mt-2.5 leading-relaxed">
                {active.parentBehavior}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-slate-400">ROLE: CHILD</span>
                <Users className="w-3.5 h-3.5 text-sky-400" />
              </div>
              <div className="text-sm font-medium text-white mt-2.5 leading-relaxed">
                {active.childBehavior}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-slate-400">ROLE: GUEST</span>
                <Users className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="text-sm font-medium text-white mt-2.5 leading-relaxed">
                {active.guestBehavior}
              </div>
            </div>

            <div className="sm:col-span-3 rounded-xl border border-white/10 bg-[#05070b] p-4 flex items-start gap-3">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
                  Dialplan Precedence ([internal])
                </div>
                <p className="text-xs sm:text-sm font-mono text-slate-200 mt-1">{active.dialplanRule}</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-white/10 bg-[#05070b] p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <span className="inline-flex items-center gap-2 text-xs font-mono text-slate-300">
                  <Terminal className="w-3.5 h-3.5 text-sky-400" />
                  AstDB Keys Synced via AMI
                </span>
                <span className={`text-[11px] font-mono px-2 py-0.5 rounded border ${active.accent}`}>
                  {active.astdbMode}
                </span>
              </div>
              <ul className="mt-3 space-y-1.5 font-mono text-xs text-emerald-300">
                {active.sampleAstDb.map((line) => (
                  <li key={line} className="px-2.5 py-1.5 rounded bg-white/[0.03] border border-white/5">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-[11px] text-slate-500 mt-3">
              On startup, <code className="text-slate-300">calld</code> runs <code className="text-slate-300">resync_policy()</code> so Asterisk AstDB stays consistent across container restarts.
            </p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
