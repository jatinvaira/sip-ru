import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeftRight,
  Database,
  Lock,
  RefreshCw,
  Server,
  ShieldAlert,
  Smartphone,
  Terminal,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { HOUSE_MODES } from '../data/platformData';

type DiagramTab = 'topology' | 'policy' | 'recovery';

export function SystemDiagrams() {
  const [tab, setTab] = useState<DiagramTab>('topology');
  const [modeId, setModeId] = useState<(typeof HOUSE_MODES)[number]['id']>('bedtime');
  const activeMode = HOUSE_MODES.find((m) => m.id === modeId) ?? HOUSE_MODES[0];

  return (
    <section id="diagrams" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <div className="mb-10 flex flex-col justify-between gap-6 border-b border-stone-200 pb-6 md:flex-row md:items-end">
        <div>
          <span className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-700">
            Visual System Design &amp; Policy Matrix
          </span>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#111318] sm:text-4xl">
            How every call, token, and house policy flows.
          </h2>
        </div>

        <div className="flex flex-wrap rounded-xl border border-stone-200 bg-white p-1 shadow-xs">
          {[
            { id: 'topology', label: 'System Topology' },
            { id: 'policy', label: 'House Policy Matrix' },
            { id: 'recovery', label: 'Telemetry & Security' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as DiagramTab)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === t.id
                  ? 'bg-[#111318] text-white'
                  : 'text-stone-600 hover:text-[#111318]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'topology' && (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs sm:p-10">
          <div className="grid items-stretch gap-6 lg:grid-cols-[1fr_auto_1fr]">
            {/* Client Box */}
            <div className="min-w-0 rounded-xl border border-stone-200 bg-stone-50/70 p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Devices (Android / Linux)
                </span>
                <Smartphone className="h-4 w-4 text-stone-400" />
              </div>
              <div className="space-y-3">
                <div className="rounded-lg border border-stone-200 bg-white p-3.5">
                  <div className="text-xs font-bold text-[#111318]">
                    Flutter Softphone (apps/phone)
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-stone-500">
                    9 screens · PhoneSession · call-waiting state machine
                  </div>
                </div>
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5">
                  <div className="text-xs font-bold text-[#111318]">
                    SipController + Linphone / sip_ua
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-stone-600">
                    Android UDP/TCP/TLS + RTP · Desktop TCP/WSS
                  </div>
                </div>
                <div className="rounded-lg border border-stone-200 bg-white p-3.5">
                  <div className="text-xs font-bold text-[#111318]">
                    AccountStorage (flutter_secure_storage)
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-stone-500">
                    account_json_v2 + split account_secrets_v1
                  </div>
                </div>
              </div>
            </div>

            {/* Transport Arrow */}
            <div className="flex flex-col items-center justify-center gap-2 py-2">
              <div className="rounded-full border border-stone-300 bg-white px-3 py-1 font-mono text-[11px] font-semibold text-[#111318] shadow-xs">
                LAN / WireGuard
              </div>
              <ArrowLeftRight className="h-5 w-5 rotate-90 text-emerald-600 lg:rotate-0" />
              <div className="text-center font-mono text-[11px] text-stone-500">
                <div>SIP :5060 / :5061 TLS</div>
                <div>RTP 10000–10100 UDP</div>
                <div>REST + WS :8090</div>
              </div>
            </div>

            {/* Server Box */}
            <div className="min-w-0 rounded-xl border border-stone-800 bg-[#111318] p-4 text-stone-100 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-sky-400">
                  Home PBX Host (Docker Compose)
                </span>
                <Server className="h-4 w-4 text-stone-400" />
              </div>
              <div className="space-y-3">
                <div className="rounded-lg border border-stone-700 bg-stone-900/90 p-3.5">
                  <div className="text-xs font-bold text-white">
                    calld Control Plane (Rust Axum :8090)
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-stone-400">
                    Argon2id · Provisioning · ARI WS :8088 · AMI :5038
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-stone-700 bg-stone-900/60 p-3">
                    <div className="text-xs font-bold text-emerald-400">Asterisk 20 PJSIP</div>
                    <div className="mt-1 font-mono text-[11px] text-stone-400">
                      [internal] · ConfBridge · MixMonitor
                    </div>
                  </div>
                  <div className="rounded-lg border border-stone-700 bg-stone-900/60 p-3">
                    <div className="text-xs font-bold text-amber-400">SQLite Stores</div>
                    <div className="mt-1 font-mono text-[11px] text-stone-400">
                      calld.db · realtime · cdr.sqlite3
                    </div>
                  </div>
                </div>
                <div className="rounded-lg border border-stone-700 bg-stone-900/60 p-3.5">
                  <div className="text-xs font-bold text-white">
                    Isolated Bridge (sip_internal)
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-stone-400">
                    ARI &amp; AMI never exposed to host · Caddy HTTPS optional
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'policy' && (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 lg:flex-row lg:items-center">
            <div>
              <h3 className="text-xl font-bold text-[#111318]">
                Interactive Household Mode Simulator
              </h3>
              <p className="mt-1 text-sm text-stone-600">
                Select a mode to inspect AstDB keys synced via AMI and per-role{' '}
                <code className="font-mono text-emerald-700">[internal]</code> routing.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {HOUSE_MODES.map((m) => {
                const selected = m.id === modeId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModeId(m.id)}
                    className={`relative rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition cursor-pointer ${
                      selected
                        ? 'text-white'
                        : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {selected && (
                      <motion.span
                        layoutId="anyspace-mode-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-[#111318]"
                      />
                    )}
                    <span className="relative z-10">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeMode.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="mt-6 grid gap-5 lg:grid-cols-12"
            >
              <div className="grid gap-3.5 sm:grid-cols-3 lg:col-span-7">
                {[
                  { role: 'PARENT', text: activeMode.parentBehavior, color: 'text-emerald-700' },
                  { role: 'CHILD', text: activeMode.childBehavior, color: 'text-blue-700' },
                  { role: 'GUEST', text: activeMode.guestBehavior, color: 'text-amber-700' },
                ].map((card) => (
                  <div
                    key={card.role}
                    className="rounded-xl border border-stone-200 bg-stone-50/70 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-mono text-[11px] font-bold ${card.color}`}>
                        ROLE: {card.role}
                      </span>
                      <Users className="h-3.5 w-3.5 text-stone-400" />
                    </div>
                    <p className="mt-2.5 text-xs font-medium leading-relaxed text-[#111318] sm:text-sm">
                      {card.text}
                    </p>
                  </div>
                ))}

                <div className="flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50 p-4 sm:col-span-3">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-stone-500">
                      Dialplan Evaluation ([internal])
                    </div>
                    <p className="mt-1 font-mono text-xs text-[#111318]">{activeMode.dialplanRule}</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-stone-800 bg-[#111318] p-4 text-stone-200 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
                    <span className="inline-flex items-center gap-2 font-mono text-xs text-stone-300">
                      <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                      AstDB Keys Synced via AMI
                    </span>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                      {activeMode.astdbMode}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-1.5 font-mono text-xs text-emerald-300">
                    {activeMode.sampleAstDb.map((line) => (
                      <li key={line} className="rounded border border-stone-800 bg-stone-900/70 px-2.5 py-1.5">
                        {line}
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="mt-3 text-[11px] text-stone-400">
                  Explicit per-extension forwarding (<code className="text-stone-200">forward_mode=always</code>) takes precedence over DND.
                </p>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {tab === 'recovery' && (
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs sm:p-10">
          <div className="grid gap-4 md:grid-cols-4">
            {[
              {
                step: '01',
                title: 'ARI WebSocket Stream',
                desc: 'Maintains a persistent /ari/events?subscribeAll=true socket with 5s auto-reconnect to track ChannelCreated, Up, and Destroyed.',
                icon: RefreshCw,
              },
              {
                step: '02',
                title: '120s CDR Reconciliation',
                desc: 'Backfills missed call_records from Asterisk cdr.sqlite3 and derives ended_at from start + duration without shifting historical rows.',
                icon: Database,
              },
              {
                step: '03',
                title: 'Boot-Time AstDB Resync',
                desc: 'calld calls resync_policy() on startup so mode, role, DND, forward, and recording flags survive Asterisk restarts.',
                icon: Server,
              },
              {
                step: '04',
                title: 'Hardened Network Guard',
                desc: 'Refuses non-loopback binds with default secrets, limits login failures (>10/min), and keeps ARI/AMI inside sip_internal.',
                icon: Lock,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-xl border border-stone-200 bg-stone-50/70 p-5"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-emerald-700">
                      STEP {item.step}
                    </span>
                    <Icon className="h-4 w-4 text-stone-400" />
                  </div>
                  <h3 className="text-sm font-bold text-[#111318]">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
