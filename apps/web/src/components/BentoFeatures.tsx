import { motion } from 'framer-motion';
import {
  Activity,
  Cpu,
  KeyRound,
  Layers,
  PhoneCall,
  Radio,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { DIALPLAN_CODES } from '../data/platformData';

const FEATURES = [
  {
    num: '01',
    icon: KeyRound,
    title: 'Zero-Touch Family Provisioning',
    desc: 'Admins create 4-digit extensions and member accounts; Rust calld generates 24-character SIP secrets, populates PJSIP realtime tables, and delivers credentials over Argon2-authenticated APIs.',
    span: 'md:col-span-2',
    tag: 'ps_endpoints · ps_auths · ps_aors (max 5 devices)',
  },
  {
    num: '02',
    icon: Smartphone,
    title: 'Dual-Engine Flutter Softphone',
    desc: 'One SipController interface swaps native Linphone (Android UDP/TCP/TLS + RTP audio) for sip_ua (Linux/desktop TCP & WSS), with a 9-screen UI and PhoneSession call-waiting state machine.',
    span: '',
    tag: 'Android Linphone + Desktop sip_ua',
  },
  {
    num: '03',
    icon: ShieldCheck,
    title: '6 Household Policy Modes',
    desc: 'Switch between normal, dinner, school, bedtime, away, and emergency modes. Syncs Asterisk AstDB via AMI TCP so [internal] enforces role-based DND and forwarding per call.',
    span: '',
    tag: 'parent · child · guest roles',
  },
  {
    num: '04',
    icon: Radio,
    title: 'Real-Time ARI + 120s CDR Backfill',
    desc: 'Subscribes to Asterisk ARI WebSocket (/ari/events?subscribeAll=true) for live call dispositions and reconciles missed history from Asterisk CDR SQLite every 120 seconds.',
    span: '',
    tag: 'ARI WS + cdr.sqlite3',
  },
  {
    num: '05',
    icon: Activity,
    title: 'BLF Presence & Scoped WebSockets',
    desc: 'PresenceScreen checks live ps_contacts registrations instead of static endpoints. /api/v1/ws pushes house_mode to all members while restricting raw call telemetry to admins.',
    span: '',
    tag: 'ps_contacts + /api/v1/ws',
  },
  {
    num: '06',
    icon: PhoneCall,
    title: 'In-Call Controls, Intercom & Recording',
    desc: 'Animated InCallScreen with elapsed timer, mute, speaker/Bluetooth audio routing, hold/resume, DTMF keypad, policy-checked blind REFER transfer, intercom paging, and opt-in MixMonitor WAV recording.',
    span: 'md:col-span-2',
    tag: 'DTMF · Hold · Blind REFER · ConfBridge · MixMonitor',
  },
  {
    num: '07',
    icon: Cpu,
    title: 'Encrypted Client Secrets & Hardened Server',
    desc: 'Splits metadata from secrets in flutter_secure_storage, enforces >10 fails/min login rate limits, validates transfer destinations, guards non-loopback default secrets, and supports AES-256-CBC backups.',
    span: '',
    tag: 'Argon2id · CORS allowlist · UFW/WireGuard',
  },
];

export function BentoFeatures() {
  return (
    <section id="features" className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
      <div className="mb-14 flex flex-col justify-between gap-6 border-b border-stone-200 pb-8 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <span className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-700">
            Platform Capabilities
          </span>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#111318] sm:text-4xl">
            Everything required to run a private household phone network.
          </h2>
        </div>
        <p className="max-w-sm text-sm text-stone-600">
          Built with Asterisk 20, Rust (Axum/Tokio/SQLx), and Flutter for deterministic routing,
          zero cloud lock-in, and multi-device reliability.
        </p>
      </div>

      {/* 1px grid-bordered bento layout */}
      <div className="grid gap-px overflow-hidden rounded-2xl border border-stone-200 bg-stone-200 md:grid-cols-3">
        {FEATURES.map((f, i) => {
          const Icon = f.icon;
          return (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.35, delay: i * 0.04 }}
              className={`bento-card flex flex-col justify-between bg-white p-7 transition hover:bg-stone-50/70 ${f.span}`}
            >
              <div>
                <div className="mb-5 flex items-center justify-between">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-stone-50 text-[#111318]">
                    <Icon className="h-4 w-4 text-emerald-600" />
                  </span>
                  <span className="font-mono text-xs font-medium text-stone-400">
                    {f.num}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#111318]">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  {f.desc}
                </p>
              </div>
              <div className="mt-6 pt-3">
                <span className="inline-block rounded-md border border-stone-200 bg-stone-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-stone-600">
                  {f.tag}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Dialplan special codes strip */}
      <div className="mt-14">
        <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-blue-600" />
            <h3 className="text-lg font-bold text-[#111318]">
              Asterisk <code className="font-mono text-emerald-700">[internal]</code> Dialplan &amp; Service Codes
            </h3>
          </div>
          <span className="font-mono text-xs text-stone-500">
            deploy/asterisk/asterisk/etc/extensions.conf
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DIALPLAN_CODES.map((entry) => (
            <div
              key={entry.code}
              className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs transition hover:border-stone-300"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-800">
                  {entry.code}
                </span>
                <span className="truncate font-mono text-[11px] text-stone-500">{entry.app}</span>
              </div>
              <div className="mt-2.5 text-sm font-bold text-[#111318]">{entry.name}</div>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">{entry.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
