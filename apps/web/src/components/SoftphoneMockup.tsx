import { motion } from 'framer-motion';
import {
  Activity,
  CheckCircle2,
  Lock,
  PhoneCall,
  Radio,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';

type Preset = {
  id: string;
  label: string;
  sidebarActive: number;
  profile: string;
  transport: string;
  endpoint: string;
  telemetry: string;
  policyState: string;
  cmd: string;
  badge: string;
  logs: string[];
};

const PRESETS: Preset[] = [
  {
    id: 'active-call',
    label: 'Active Call · 1001→1002',
    sidebarActive: 0,
    profile: 'Family PBX · Linphone Android',
    transport: 'UDP 5060 · RTP 10000–10100',
    endpoint: 'PJSIP/1001 ↔ PJSIP/1002',
    telemetry: 'Opus 48kHz · 02:14 · Call Waiting Ready',
    policyState: 'houseMode: normal · MixMonitor: off',
    cmd: 'asterisk -rx "pjsip show contacts" && calld-ari /ari/events',
    badge: 'Audio: Earpiece / Speaker / BT',
    logs: [
      '[ari] ChannelCreated PJSIP/1001-0000001c -> dialplan exten 1002',
      '[dialplan] [internal] mode=normal dnd=0 fwd=off -> Dial(PJSIP/1002,30)',
      '[ari] ChannelStateChange state=Up -> call_records disposition=answered',
    ],
  },
  {
    id: 'bedtime',
    label: 'Bedtime Policy · AMI',
    sidebarActive: 1,
    profile: 'House Mode · Admin Override',
    transport: 'AMI TCP :5038 → AstDB',
    endpoint: 'family/mode = bedtime',
    telemetry: 'Parent: Ring · Child/Guest: DND=1',
    policyState: 'child→parent allowed · child→child blocked',
    cmd: 'POST /api/v1/house {"mode":"bedtime"}',
    badge: 'WS broadcast → all connected phones',
    logs: [
      '[ami] database put family mode bedtime -> Response: Success',
      '[ami] sync_extension 1002 dnd=1 role=child -> AstDB updated',
      '[ws] broadcast {"type":"house_mode","mode":"bedtime"} (admin+member)',
    ],
  },
  {
    id: 'provision',
    label: 'Zero-Touch Provision',
    sidebarActive: 5,
    profile: 'Admin Console · PJSIP Realtime',
    transport: 'SQLite Sorcery · max_contacts=5',
    endpoint: '1004 · Study Desk (active)',
    telemetry: '24-char secret generated via OsRng',
    policyState: 'GET /api/v1/extensions/1004/credentials',
    cmd: 'POST /api/v1/extensions {"id":"1004","display_name":"Study Desk"}',
    badge: 'Argon2id + 7-day Bearer Session',
    logs: [
      '[provision] wrote ps_aors(max_contacts=5), ps_auths(digest), ps_endpoints',
      '[provision] verify_endpoint_visible("1004") -> true (status=active)',
      '[audit] extension_create 1004 by admin -> logged in audit_events',
    ],
  },
  {
    id: 'desktop',
    label: 'Desktop · sip_ua',
    sidebarActive: 4,
    profile: 'External / Desktop · sip_ua',
    transport: 'TCP / WSS (UDP guarded)',
    endpoint: 'sip:1001@192.168.1.10',
    telemetry: 'BLF ps_contacts · 120s CDR Backfill',
    policyState: 'flutter_secure_storage · split secrets',
    cmd: 'flutter run -d linux  # SipUaController (TCP/TLS)',
    badge: 'AccountStorage: account_secrets_v1',
    logs: [
      '[sip_controller] Platform.isLinux -> selected SipUaController (TCP/WSS)',
      '[presence] queried ps_contacts -> 1001 registered, 1002 registered',
      '[cdr] reconcile_from_cdr -> backfilled 0 missed rows (ended = start + dur)',
    ],
  },
];

const SIDEBAR_ITEMS = ['Dial', 'House', 'Contacts', 'History', 'BLF', 'Admin', 'Settings'];

export function SoftphoneMockup() {
  const [active, setActive] = useState<string>('active-call');
  const preset = PRESETS.find((p) => p.id === active) ?? PRESETS[0];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.1 }}
      className="mx-auto mt-14 max-w-5xl overflow-hidden rounded-2xl border border-stone-300/90 bg-white shadow-[0_28px_70px_-20px_rgba(17,19,24,0.16)]"
    >
      {/* Window chrome */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-stone-300" />
          <span className="h-3 w-3 rounded-full bg-stone-300" />
          <span className="h-3 w-3 rounded-full bg-stone-300" />
          <span className="ml-2 font-mono text-xs text-stone-500">
            calld :8090 · asterisk :5060
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActive(p.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                active === p.id
                  ? 'bg-[#111318] text-white'
                  : 'text-stone-600 hover:bg-stone-200/70 hover:text-[#111318]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* App body */}
      <div className="grid md:grid-cols-[210px_1fr]">
        {/* Sidebar */}
        <div className="hidden border-r border-stone-200 bg-stone-50/60 p-4 text-left md:block">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Phone Shell
          </div>
          <div className="mb-5 rounded-lg border border-stone-200 bg-white px-3 py-2 font-mono text-xs font-semibold text-[#111318] shadow-xs">
            family-sip-pbx
          </div>
          <div className="space-y-1 text-xs">
            {SIDEBAR_ITEMS.map((item, idx) => (
              <div
                key={item}
                className={`rounded-md px-2.5 py-1.5 font-medium ${
                  idx === preset.sidebarActive
                    ? 'bg-emerald-600/10 font-semibold text-emerald-700'
                    : 'text-stone-500'
                }`}
              >
                {item}
              </div>
            ))}
          </div>
        </div>

        {/* Main panels */}
        <div className="min-w-0 space-y-4 bg-white p-4 text-left sm:p-5">
          {/* Status bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/80 px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600/10 px-2.5 py-0.5 font-semibold text-emerald-700">
                <Radio className="h-3 w-3" /> PJSIP Registered
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-600/10 px-2.5 py-0.5 font-semibold text-blue-700">
                <PhoneCall className="h-3 w-3" /> {preset.profile}
              </span>
              <span className="rounded-md border border-stone-200 bg-white px-2.5 py-0.5 font-mono text-[11px] text-stone-600">
                {preset.endpoint}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-stone-500">
              <Lock className="h-3 w-3 text-emerald-600" /> LAN / WireGuard Only
            </span>
          </div>

          {/* 3-col metrics */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-stone-200 bg-white p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-stone-500">
                <Server className="h-3.5 w-3.5 text-blue-600" />
                Transport &amp; Media
              </div>
              <div className="mt-1.5 font-mono text-xs font-semibold text-[#111318]">
                {preset.transport}
              </div>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-stone-500">
                <Activity className="h-3.5 w-3.5 text-emerald-600" />
                Session Telemetry
              </div>
              <div className="mt-1.5 font-mono text-xs font-semibold text-[#111318]">
                {preset.telemetry}
              </div>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-stone-500">
                <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
                Policy Enforcement
              </div>
              <div className="mt-1.5 font-mono text-xs font-semibold text-[#111318]">
                {preset.policyState}
              </div>
            </div>
          </div>

          {/* Embedded dark terminal */}
          <div className="rounded-xl border border-stone-800 bg-[#111318] p-4 font-mono text-xs">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-2 text-stone-400">
              <span className="text-sky-400">$ {preset.cmd}</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> {preset.badge}
              </span>
            </div>
            <div className="space-y-1 text-stone-300">
              {preset.logs.map((line, i) => (
                <div key={i} className="truncate">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
