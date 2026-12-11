import { useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, Cpu, Database, Radio, Server, Smartphone } from 'lucide-react';

const NODES = [
  {
    id: 'client',
    label: 'Flutter Softphone',
    sub: 'Linphone Android (UDP/RTP) · sip_ua Desktop (TCP/WSS)',
    badge: '9 Screens',
    icon: Smartphone,
    color: 'emerald',
    details: 'PhoneSession manages registration, call-waiting routing, split secure storage, and live house-mode updates.',
  },
  {
    id: 'calld',
    label: 'Rust Control Plane (calld)',
    sub: 'Axum :8090 · Argon2id · ARI WS · AMI TCP · 120s CDR',
    badge: '20+ Endpoints',
    icon: Cpu,
    color: 'cyan',
    details: 'Authenticates household members, generates 24-char SIP secrets, syncs AstDB policies, and streams admin telemetry.',
  },
  {
    id: 'asterisk',
    label: 'Asterisk 20 PBX',
    sub: 'PJSIP Realtime :5060 · RTP 10000–10100 · [internal]',
    badge: 'Isolated Bridge',
    icon: Server,
    color: 'amber',
    details: 'Reads ps_endpoints/ps_auths/ps_aors via Sorcery SQLite and enforces role, DND, forward, and MixMonitor rules.',
  },
] as const;

export function TelephonyTopology() {
  const [active, setActive] = useState<string>('calld');
  const current = NODES.find((n) => n.id === active) ?? NODES[1];

  return (
    <div className="glass-panel rounded-2xl p-5 sm:p-6 shadow-2xl shadow-black/60 relative overflow-hidden">
      <div className="absolute -top-24 -right-24 w-56 h-56 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          <span className="text-xs font-mono uppercase tracking-wider text-slate-300">
            Live LAN / VPN Topology
          </span>
        </div>
        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
          SIP 200 OK · Zero WAN Ports
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {NODES.map((node, index) => {
          const Icon = node.icon;
          const isSelected = node.id === active;
          const ringClass =
            node.color === 'emerald'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : node.color === 'cyan'
                ? 'border-sky-500/40 bg-sky-500/10 text-sky-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-300';

          return (
            <div key={node.id}>
              <button
                type="button"
                onClick={() => setActive(node.id)}
                className={`w-full text-left rounded-xl p-3.5 border transition-all cursor-pointer ${
                  isSelected
                    ? 'border-white/25 bg-white/[0.06] shadow-lg'
                    : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg border ${ringClass}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-white">{node.label}</div>
                      <div className="text-xs font-mono text-slate-400 mt-0.5">{node.sub}</div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-300 shrink-0">
                    {node.badge}
                  </span>
                </div>
              </button>
              {index < NODES.length - 1 && (
                <div className="flex items-center justify-between px-6 py-1.5 text-[11px] font-mono text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Activity className="w-3 h-3 text-sky-400" />
                    {index === 0 ? 'Bearer REST + /api/v1/ws' : 'ARI WS :8088 + AMI :5038'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Radio className="w-3 h-3 text-emerald-400" />
                    {index === 0 ? 'SIP/RTP via SipController' : 'SQLite Sorcery + CDR'}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <motion.div
        key={current.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="mt-4 rounded-xl border border-white/10 bg-[#05070b]/90 p-3.5 flex items-start gap-3"
      >
        <Database className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-300 leading-relaxed">{current.details}</p>
      </motion.div>
    </div>
  );
}
