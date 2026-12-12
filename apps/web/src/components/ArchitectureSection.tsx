import { Check, Cpu, Server, Smartphone } from 'lucide-react';
import { useState } from 'react';

const TABS = [
  {
    id: 'dialplan',
    label: 'extensions.conf',
    code: `; Policy written by calld into AstDB over AMI
[internal]
exten => *97,1,VoiceMailMain(\${CALLERID(num)}@default)
exten => 9000,1,Answer()
 same => n,ConfBridge(9000)
exten => 8000,1,Dial(PJSIP/1001&PJSIP/1002,45)
exten => 8001,1,Page(PJSIP/1001&PJSIP/1002,di,120)
exten => _*8XXXX,1,PickupChan(PJSIP/\${EXTEN:2})

exten => _1XXX,1,Set(CALLEE=\${EXTEN})
 same => n,Set(MODE=\${DB(family/mode)})
 same => n,Set(CALLER_ROLE=\${DB(family/role/\${CALLERID(num)})})
 same => n,Set(CALLEE_ROLE=\${DB(family/role/\${CALLEE})})
 same => n,GotoIf($["\${MODE}"="school" & "\${CALLER_ROLE}"="child" & "\${CALLEE_ROLE}"!="parent"]?blocked,1)
 same => n,GotoIf($["\${MODE}"="bedtime" & "\${CALLER_ROLE}"="child" & "\${CALLEE_ROLE}"!="parent"]?blocked,1)
 same => n,GotoIf($["\${DB(family/fwd/\${CALLEE})}"="always"]?forward,1)
 same => n,GotoIf($["\${DB(family/dnd/\${CALLEE})}"="1"]?dnd,1)
 same => n,Dial(PJSIP/\${CALLEE},30)`,
  },
  {
    id: 'realtime',
    label: 'PJSIP Realtime SQLite',
    code: `-- Written atomically by services/calld/src/provision.rs
INSERT INTO ps_aors (id, max_contacts, remove_existing)
VALUES ('1003', 5, 'no');

INSERT INTO ps_auths (id, auth_type, password, username)
VALUES ('1003', 'digest', '<24-char-OsRng-secret>', '1003');

INSERT INTO ps_endpoints (
  id, transport, aors, auth, context, disallow, allow, direct_media
) VALUES (
  '1003', 'transport-udp', '1003', '1003',
  'internal', 'all', 'opus,ulaw,alaw', 'no'
);`,
  },
  {
    id: 'compose',
    label: 'docker-compose.yml',
    code: `services:
  asterisk:
    image: andrius/asterisk:20
    ports:
      - "\${SIP_BIND:-0.0.0.0}:5060:5060/udp"
      - "\${RTP_START:-10000}-\${RTP_END:-10100}:10000-10100/udp"
    networks: [sip_internal] # ARI 8088 & AMI 5038 NOT published to host

  calld:
    build: ../../services/calld
    environment:
      - REALTIME_DB_PATH=/var/lib/asterisk/realtime.sqlite3
      - ARI_URL=http://asterisk:8088/ari
      - AMI_HOST=asterisk
    ports:
      - "\${CALLD_BIND:-127.0.0.1}:8090:8090"
    networks: [sip_internal]`,
  },
  {
    id: 'calld-api',
    label: 'calld Endpoints',
    code: `GET  /health                             # Liveness probe
POST /api/v1/auth/login                  # Argon2 + 7-day Bearer token
GET  /api/v1/extensions/:id/credentials  # Zero-touch SIP secret fetch
POST /api/v1/extensions                  # Provision 4-digit PJSIP endpoint
POST /api/v1/house                       # Set normal|dinner|school|bedtime|away|emergency
GET  /api/v1/presence                    # Live ps_contacts registration check
GET  /api/v1/calls/history               # ARI + 120s CDR SQLite history
WS   /api/v1/ws                          # Scoped house_mode & admin ARI events`,
  },
];

export function ArchitectureSection() {
  const [tab, setTab] = useState('dialplan');
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <section id="architecture" className="bg-[#111318] py-24 text-stone-100">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
          <div className="min-w-0">
            <span className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-400">
              System Design
            </span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Three clean planes. Zero magic.
            </h2>
            <p className="mt-4 text-base text-stone-400">
              Family SIP cleanly separates the softphone UI, the Rust control plane, and
              the Asterisk media engine so SIP credentials, call routing, and telemetry
              stay deterministic and auditable.
            </p>

            <div className="mt-8 space-y-6">
              {[
                {
                  icon: Smartphone,
                  title: '1. Softphone & SipController (apps/phone + packages/)',
                  text: '9-screen Flutter UI talks only to SipController and calld. Swaps native Android Linphone (UDP/TCP/TLS + RTP) for desktop sip_ua (TCP/WSS) without leaking engine types.',
                },
                {
                  icon: Cpu,
                  title: '2. Rust Control Plane (services/calld)',
                  text: 'Axum + Tokio + SQLx service owning Argon2id auth, PJSIP realtime provisioning, ARI WebSocket call tracking, 120s CDR backfill, and AMI AstDB policy sync.',
                },
                {
                  icon: Server,
                  title: '3. Asterisk 20 Media PBX (deploy/asterisk)',
                  text: 'Containerized PJSIP realtime PBX reading SQLite Sorcery tables and AstDB flags on every call—keeping ARI (:8088) and AMI (:5038) isolated on sip_internal.',
                },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <div key={step.title} className="flex gap-4">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-700 bg-stone-900 text-emerald-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">{step.title}</h3>
                      <p className="mt-1 text-sm text-stone-400">{step.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="min-w-0 overflow-hidden rounded-2xl border border-stone-800 bg-[#090b0f] shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-800 bg-[#14171f] px-4 py-2.5">
              <div className="flex flex-wrap gap-1.5">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`rounded-md px-3 py-1 font-mono text-xs transition cursor-pointer ${
                      tab === t.id
                        ? 'bg-emerald-600 text-white'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-stone-300 scrollbar-thin">
              <code>{current.code}</code>
            </pre>
          </div>
        </div>

        {/* Security & persistence callout strip */}
        <div
          id="security"
          className="mt-16 grid gap-4 rounded-2xl border border-stone-800 bg-stone-900/60 p-6 sm:grid-cols-3"
        >
          {[
            'ARI (:8088) and AMI (:5038) remain private on Docker bridge sip_internal',
            'calld refuses non-loopback binds when default placeholder secrets are active',
            'Toll-fraud guard restricts transfers & forwards to 1XXX, 8000, 9000, and *97',
          ].map((item) => (
            <div key={item} className="flex items-start gap-2.5 text-sm text-stone-200">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
