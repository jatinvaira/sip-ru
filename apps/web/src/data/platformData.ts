export interface ArchitectureLayer {
  id: string;
  tag: string;
  path: string;
  title: string;
  accent: 'emerald' | 'cyan' | 'amber' | 'violet';
  summary: string;
  bullets: string[];
  tech: string[];
}

export interface DialplanCode {
  code: string;
  name: string;
  app: string;
  description: string;
}

export interface HouseModePolicy {
  id: 'normal' | 'dinner' | 'school' | 'bedtime' | 'away' | 'emergency';
  label: string;
  tagline: string;
  accent: string;
  astdbMode: string;
  parentBehavior: string;
  childBehavior: string;
  guestBehavior: string;
  dialplanRule: string;
  sampleAstDb: string[];
}

export interface SetupGuide {
  id: string;
  label: string;
  subtitle: string;
  badge: string;
  prerequisites: string[];
  steps: {
    title: string;
    note: string;
    command: string;
  }[];
}

export interface EnvVarEntry {
  name: string;
  defaultVal: string;
  description: string;
}

export interface ApiEndpoint {
  method: 'GET' | 'POST' | 'DELETE' | 'WS';
  path: string;
  auth: 'Public' | 'Bearer' | 'Owner / Admin' | 'Admin';
  category: 'Auth & Self' | 'Extensions & Users' | 'Policy, Directory & Telemetry';
  description: string;
}

export interface PhoneFeatureTab {
  id: string;
  label: string;
  screen: string;
  title: string;
  description: string;
  highlights: string[];
  previewTitle: string;
  previewSubtitle: string;
  previewItems: { label: string; value: string; tone?: 'emerald' | 'amber' | 'cyan' | 'slate' }[];
}

export const ARCHITECTURE_LAYERS: ArchitectureLayer[] = [
  {
    id: 'pbx',
    tag: 'Media & SIP Plane',
    path: 'deploy/asterisk',
    title: 'Asterisk 20 PBX + PJSIP Realtime',
    accent: 'amber',
    summary:
      'Dockerized Asterisk 20 container reading dynamic endpoints, auths, and multi-device AORs from SQLite via Sorcery while enforcing household policy in [internal].',
    bullets: [
      'Sorcery realtime bindings for ps_endpoints, ps_auths, ps_aors, and live ps_contacts',
      'Up to 5 concurrent devices per extension (max_contacts=5, remove_existing=no)',
      'Policy-enforced dialplan: role gating, forward-over-DND precedence, MixMonitor WAV recording',
      'Built-in ConfBridge (9000), VoiceMailMain (*97), Ring Group (8000), Intercom (8001), Directed Pickup (*8XXXX)',
    ],
    tech: ['Asterisk 20', 'PJSIP Realtime', 'Sorcery', 'SQLite3', 'Docker Compose'],
  },
  {
    id: 'calld',
    tag: 'Control Plane',
    path: 'services/calld',
    title: 'Rust Control Plane (calld)',
    accent: 'cyan',
    summary:
      'High-assurance Axum + Tokio + SQLx service owning authentication, extension provisioning, ARI call telemetry, CDR backfill, and AMI AstDB synchronization.',
    bullets: [
      'Argon2id password hashing (OsRng), 7-day revocable Bearer sessions, >10 fails/min login rate limit',
      'Atomic 24-char SIP secret generation + PJSIP realtime DB writes with visibility verification',
      'Persistent ARI WebSocket (/ari/events?subscribeAll=true) + 120s CDR SQLite reconciliation loop',
      'Async AMI TCP client syncing mode, DND, forward, role, and recording flags into AstDB on change & boot',
      'Privacy-scoped /api/v1/ws broadcast + non-loopback default-secret guard + SIGINT/SIGTERM drain',
    ],
    tech: ['Rust 2021', 'Axum 0.8', 'Tokio', 'SQLx SQLite', 'Argon2', 'reqwest'],
  },
  {
    id: 'controller',
    tag: 'SIP Abstraction',
    path: 'packages/sip_controller',
    title: 'Engine-Agnostic SipController',
    accent: 'emerald',
    summary:
      'Clean Dart interface isolating the Flutter UI from underlying SIP stacks—swapping native Linphone on Android for sip_ua on Linux/desktop.',
    bullets: [
      'Unified Stream<RegistrationState> and Stream<CallState> across mobile and desktop engines',
      'Runtime Android microphone, notification, and Bluetooth Connect permission checks before REGISTER',
      'Explicit UnsupportedError guard when desktop sip_ua is handed a UDP-only profile',
      'Supports mute, hold/resume, RFC2833/native DTMF, blind REFER transfers, and audio route switching',
    ],
    tech: ['Dart >=3.5', 'SipController API', 'sip_ua', 'flutter_webrtc', 'permission_handler'],
  },
  {
    id: 'linphone',
    tag: 'Native Android Bridge',
    path: 'packages/linphone_flutter_plugin',
    title: 'Linphone Android SDK Plugin',
    accent: 'violet',
    summary:
      'Hardened Java MethodChannel & EventChannel bridge wrapping org.linphone:linphone-sdk-android:5.2.99 for full UDP/TCP/TLS SIP and RTP audio.',
    bullets: [
      'Tears down prior Core instances cleanly on re-login so old extensions do not remain registered',
      'Streams detailed call states + remote identities and raises high-importance incoming call notifications',
      'Idempotent speaker routing and native mute state return synchronization',
      'Debug logging automatically gated behind FLAG_DEBUGGABLE for release builds',
    ],
    tech: ['Java', 'Linphone SDK 5.2.99', 'MethodChannel', 'EventChannel', 'Android Foreground'],
  },
  {
    id: 'phone',
    tag: 'Softphone Client',
    path: 'apps/phone',
    title: 'Flutter Softphone & Admin Console',
    accent: 'emerald',
    summary:
      '9-screen Flutter application with PhoneSession call-waiting state machine, encrypted flutter_secure_storage persistence, and role-gated Admin controls.',
    bullets: [
      'Dual-profile login: zero-touch Family PBX (via calld) or standalone External SIP server',
      'Splits non-sensitive prefs from secrets (account_secrets_v1) in encrypted secure storage',
      'Real-time house mode banner synced over /api/v1/ws + animated InCallScreen with elapsed timer',
      'Scoped release cleartext policy (network_security_config.xml) and key.properties signing support',
    ],
    tech: ['Flutter 3.47.7', 'PhoneSession', 'flutter_secure_storage', 'WebSocket', 'Material 3'],
  },
];

export const DIALPLAN_CODES: DialplanCode[] = [
  {
    code: '_1XXX',
    name: 'Internal Extensions',
    app: 'Dial(PJSIP/${CALLEE}, 30)',
    description:
      'Evaluates house mode + caller/callee roles, explicit forwarding, DND, and opt-in MixMonitor WAV recording before ringing and falling back to voicemail.',
  },
  {
    code: '8000',
    name: 'Whole-House Ring Group',
    app: 'Dial(PJSIP/1001&PJSIP/1002, 45)',
    description:
      'Simultaneously rings household extensions for 45 seconds and routes unanswered calls to 1001@default voicemail.',
  },
  {
    code: '8001',
    name: 'House Intercom / Page',
    app: 'Page(PJSIP/1001&PJSIP/1002, di, 120)',
    description:
      'Triggers one-way/auto-answer intercom paging across supported household endpoints using ulaw.',
  },
  {
    code: '9000',
    name: 'Family Conference Room',
    app: 'ConfBridge(9000)',
    description:
      'Answers and bridges multiple household callers into a shared multi-party audio conference.',
  },
  {
    code: '*97',
    name: 'Personal Voicemail',
    app: 'VoiceMailMain(${CALLERID(num)}@default)',
    description:
      'Authenticates directly into the calling extension’s mailbox to review or manage messages.',
  },
  {
    code: '_*8XXXX',
    name: 'Directed Call Pickup',
    app: 'PickupChan(PJSIP/${EXTEN:2})',
    description:
      'Intercepts an inbound ringing call on another household extension (e.g. *81002 picks up 1002).',
  },
];

export const HOUSE_MODES: HouseModePolicy[] = [
  {
    id: 'normal',
    label: 'Normal',
    tagline: 'Ring the person you dialed',
    accent: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
    astdbMode: 'normal',
    parentBehavior: 'Rings normally (DND=0, Forward=off)',
    childBehavior: 'Rings normally (DND=0, Forward=off)',
    guestBehavior: 'Rings normally (DND=0, Forward=off)',
    dialplanRule: 'Standard 30s ring → busy/unavailable voicemail fallback',
    sampleAstDb: [
      'family/mode = normal',
      'family/dnd/1001 = 0',
      'family/dnd/1002 = 0',
      'family/fwd/1001 = off',
    ],
  },
  {
    id: 'dinner',
    label: 'Dinner',
    tagline: 'Quiet the entire house',
    accent: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
    astdbMode: 'dinner',
    parentBehavior: 'DND=1 → straight to voicemail',
    childBehavior: 'DND=1 → straight to voicemail',
    guestBehavior: 'DND=1 → straight to voicemail',
    dialplanRule: 'Every 1XXX extension hits DB(family/dnd/${CALLEE})=1 → dnd,1',
    sampleAstDb: [
      'family/mode = dinner',
      'family/dnd/1001 = 1',
      'family/dnd/1002 = 1',
      'family/role/1002 = child',
    ],
  },
  {
    id: 'school',
    label: 'School',
    tagline: 'Quiet kids’ lines during study',
    accent: 'text-sky-400 border-sky-500/30 bg-sky-500/10',
    astdbMode: 'school',
    parentBehavior: 'Rings normally (DND=0)',
    childBehavior: 'DND=1; outbound calls restricted to parent extensions',
    guestBehavior: 'Rings normally (DND=0)',
    dialplanRule: 'MODE=school & CALLER_ROLE=child & CALLEE_ROLE!=parent → blocked,1 (vm-unavailable)',
    sampleAstDb: [
      'family/mode = school',
      'family/dnd/1001 = 0 (parent)',
      'family/dnd/1002 = 1 (child)',
      'family/role/1002 = child',
    ],
  },
  {
    id: 'bedtime',
    label: 'Bedtime',
    tagline: 'Only parents ring',
    accent: 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10',
    astdbMode: 'bedtime',
    parentBehavior: 'Rings normally (DND=0)',
    childBehavior: 'DND=1; may only call parent extensions',
    guestBehavior: 'DND=1 → straight to voicemail',
    dialplanRule: 'Only household_role=parent keeps DND=0; child→child/guest blocked in [internal]',
    sampleAstDb: [
      'family/mode = bedtime',
      'family/dnd/1001 = 0 (parent)',
      'family/dnd/1002 = 1 (child)',
      'family/dnd/1003 = 1 (guest)',
    ],
  },
  {
    id: 'away',
    label: 'Away',
    tagline: 'Forward every line to a target',
    accent: 'text-orange-400 border-orange-500/30 bg-orange-500/10',
    astdbMode: 'away',
    parentBehavior: 'Forwarded (always → away_destination)',
    childBehavior: 'Forwarded (always → away_destination)',
    guestBehavior: 'Forwarded (always → away_destination)',
    dialplanRule: 'Explicit forwarding wins over DND → Dial(PJSIP/${DB(family/fwddest/${CALLEE})}, 30)',
    sampleAstDb: [
      'family/mode = away',
      'family/fwd/1001 = always',
      'family/fwddest/1001 = 1005',
      'family/dnd/1001 = 0',
    ],
  },
  {
    id: 'emergency',
    label: 'Emergency',
    tagline: 'Clear quiet & forwarding immediately',
    accent: 'text-rose-400 border-rose-500/30 bg-rose-500/10',
    astdbMode: 'emergency',
    parentBehavior: 'Rings normally (all DND/forward cleared)',
    childBehavior: 'Rings normally (all DND/forward cleared)',
    guestBehavior: 'Rings normally (all DND/forward cleared)',
    dialplanRule: 'Resets dnd=0 and forward_mode=off across every extension + broadcasts WS event',
    sampleAstDb: [
      'family/mode = emergency',
      'family/dnd/* = 0',
      'family/fwd/* = off',
    ],
  },
];

export const PHONE_FEATURE_TABS: PhoneFeatureTab[] = [
  {
    id: 'incall',
    label: 'In-Call Controls',
    screen: 'InCallScreen',
    title: 'Animated Call Surface, DTMF & Blind Transfer',
    description:
      'Built for real household calling: pulsing incoming ring indicator, live call-duration clock, call-waiting banner with independent answer/reject routing, DTMF keypad, audio route switching (earpiece, speaker, Bluetooth), and policy-checked blind REFER transfer.',
    highlights: [
      'Rejects incoming calls with SIP 603 rather than tearing down primary active calls',
      'Synchronizes mute & speaker state directly with native Linphone callbacks',
      'Validates blind transfer targets against calld policy (/api/v1/calls/transfer) before SIP REFER',
    ],
    previewTitle: 'Kitchen · 1001',
    previewSubtitle: '02:14 · HD Opus Audio',
    previewItems: [
      { label: 'State', value: 'Connected (Linphone UDP)', tone: 'emerald' },
      { label: 'Waiting Call', value: '1002 (Answer / Ignore)', tone: 'amber' },
      { label: 'Controls', value: 'Mute · Speaker · Hold · DTMF · Transfer', tone: 'cyan' },
    ],
  },
  {
    id: 'dual',
    label: 'Dual-Profile Login',
    screen: 'LoginScreen',
    title: 'Zero-Touch Family PBX + External SIP Mode',
    description:
      'Family members never type 24-character SIP passwords. Sign in with a calld account and PhoneSession retrieves SIP credentials, domain, port, and transport automatically—or switch to Advanced / External SIP to register against any standalone PBX.',
    highlights: [
      'Silent token refresh via stored calld credentials on session expiration',
      'Splits public metadata from secrets in flutter_secure_storage (account_secrets_v1)',
      'Debug-only dev_account.json fixture isolated strictly behind kDebugMode',
    ],
    previewTitle: 'Profile A — Family PBX',
    previewSubtitle: 'Auto-provisioned via calld :8090',
    previewItems: [
      { label: 'Auth', value: 'POST /api/v1/auth/login (Argon2id)', tone: 'cyan' },
      { label: 'SIP Secret', value: 'Fetched via /extensions/1001/credentials', tone: 'emerald' },
      { label: 'Storage', value: 'Split encrypted Keystore / Keychain', tone: 'slate' },
    ],
  },
  {
    id: 'telemetry',
    label: 'BLF & Call History',
    screen: 'PresenceScreen + HistoryScreen',
    title: 'Live PJSIP Registration & Reconciled CDR Logs',
    description:
      'PresenceScreen queries Asterisk ps_contacts (actual SIP REGISTER state, not provisioned endpoints) so multi-device status stays accurate. HistoryScreen combines live ARI WebSocket events with 120-second Asterisk CDR SQLite backfill.',
    highlights: [
      'ARI WebSocket listener handles ChannelCreated, ChannelStateChange, and ChannelDestroyed',
      'CDR reconciliation derives ended_at from start + duration without overwriting history',
      '/api/v1/ws restricts raw ARI call events to admin users while broadcasting house_mode to all',
    ],
    previewTitle: 'Live Household Status',
    previewSubtitle: 'ps_contacts + ARI/CDR',
    previewItems: [
      { label: '1001 · Living Room', value: 'Registered (2 contacts)', tone: 'emerald' },
      { label: '1002 · Study Desk', value: 'Registered (1 contact)', tone: 'emerald' },
      { label: 'Last Call', value: '1001 → 1002 · answered · 48s', tone: 'cyan' },
    ],
  },
  {
    id: 'admin',
    label: 'Admin Console',
    screen: 'AdminExtensionsScreen',
    title: 'Full Extension, Member & Recording Policy Control',
    description:
      'Admin users unlock the Admin tab to provision 4-digit extensions, toggle active/disabled state in realtime SQLite, create or remove member accounts, inspect audit trails, and toggle opt-in MixMonitor call recording.',
    highlights: [
      'Creates ps_aors, ps_auths, and ps_endpoints atomically with post-write verification',
      'Disabling or deleting an extension immediately removes its PJSIP realtime records',
      'Password change revokes all other active session tokens while keeping the caller signed in',
    ],
    previewTitle: 'Admin · Extensions & Users',
    previewSubtitle: 'Role-gated RBAC controls',
    previewItems: [
      { label: 'Provision', value: 'POST /api/v1/extensions (4 digits)', tone: 'cyan' },
      { label: 'Recording', value: 'MixMonitor opt-in (AstDB synced)', tone: 'amber' },
      { label: 'Audit Trail', value: 'Last 100 security & policy events', tone: 'emerald' },
    ],
  },
];

export const SETUP_GUIDES: SetupGuide[] = [
  {
    id: 'docker-stack',
    label: '1. Full Docker PBX + calld',
    subtitle: 'Recommended host setup on Linux / Ubuntu LAN server',
    badge: 'Asterisk 20 + calld',
    prerequisites: [
      'Docker & Docker Compose v2',
      'Python 3 or sqlite3 CLI for seeding realtime.sqlite3',
      'LAN firewall allowing UDP/TCP 5060 and UDP 10000–10100 from home subnet only',
    ],
    steps: [
      {
        title: 'Clone & configure Asterisk environment',
        note: 'Set EXTERNAL_IP to your host LAN IP (advertised in SDP) and replace all placeholder ARI/AMI/extension secrets.',
        command: `git clone https://github.com/jatinvaira/sip-ru.git
cd sip-ru/deploy/asterisk
cp .env.example .env
# Edit .env: EXTERNAL_IP, ARI_PASSWORD, AMI_SECRET, EXT_1001_PASSWORD, EXT_1002_PASSWORD
# Set matching ARI_PASSWORD in asterisk/etc/ari.conf and AMI_SECRET in asterisk/etc/manager.conf`,
      },
      {
        title: 'Seed PJSIP realtime SQLite & launch stack',
        note: 'Seeds extensions 1001 & 1002 in deploy/asterisk/data/realtime.sqlite3 and starts both Asterisk and calld on the internal sip_internal bridge.',
        command: `chmod +x scripts/seed-extensions.sh
./scripts/seed-extensions.sh
docker compose up -d --build`,
      },
      {
        title: 'Run live smoke test',
        note: 'Probes Asterisk SIP OPTIONS on 5060, verifies calld /health, logs in as admin, and provisions test extension 1003.',
        command: `cd ../..
FAMILY_PBX_IP=192.168.1.10 BOOTSTRAP_ADMIN_PASSWORD=your-admin-pass ./scripts/test-stack.sh`,
      },
    ],
  },
  {
    id: 'calld-local',
    label: '2. Standalone Rust calld',
    subtitle: 'Install via npm / PyPI / crates.io / GHCR or run from source',
    badge: 'Rust · npm · PyPI · GHCR',
    prerequisites: [
      'Running Asterisk container or local Asterisk with ARI (8088) & AMI (5038)',
      'SQLite + .env configured (see services/calld/.env.example)',
    ],
    steps: [
      {
        title: 'Option A — Install published calld package',
        note: 'Install the prebuilt calld/family-sip CLI via npm or PyPI, compile from crates.io, or pull the GHCR container.',
        command: `# npm (Linux / Windows x64)
npm install -g @jatinvaira/family-sip

# PyPI (pip / pipx / uvx)
pip install family-sip-cli

# crates.io
cargo install family-sip-calld

# GitHub Container Registry
docker pull ghcr.io/jatinvaira/family-sip-calld:latest`,
      },
      {
        title: 'Option B — Configure .env & run from source',
        note: 'Point REALTIME_DB_PATH at deploy/asterisk/data/realtime.sqlite3. Note: calld refuses to bind 0.0.0.0 with default secrets unless ALLOW_DEFAULT_SECRETS=true.',
        command: `cd services/calld
cp .env.example .env
cargo fmt --check && cargo clippy --all-targets -- -D warnings && cargo test
cargo run --release`,
      },
    ],
  },
  {
    id: 'android-app',
    label: '3. Android Softphone (Linphone)',
    subtitle: 'Full UDP/TCP/TLS SIP + RTP audio over USB or LAN',
    badge: 'Android SDK 24+',
    prerequisites: [
      'Flutter 3.47.7 & Android SDK / platform-tools (adb)',
      'Android device with USB debugging enabled (or LAN access to Asterisk + HTTPS calld)',
    ],
    steps: [
      {
        title: 'Option A — Install prebuilt APK or run over USB',
        note: 'Download family-sip-android.apk from GitHub Releases, or use scripts/run-android.sh to forward calld 8090 via adb reverse and launch io.familysip.phone/.MainActivity.',
        command: `adb reverse tcp:8090 tcp:8090
./scripts/run-android.sh`,
      },
      {
        title: 'Configure release APK signing (production)',
        note: 'Release builds enforce HTTPS via network_security_config.xml (cleartext permitted only for localhost/127.0.0.1). Add key.properties to sign release builds.',
        command: `cd apps/phone/android
# Create gitignored key.properties with storeFile, storePassword, keyAlias, keyPassword
cd ..
flutter build apk --release`,
      },
    ],
  },
  {
    id: 'desktop-app',
    label: '4. Linux / Desktop (sip_ua)',
    subtitle: 'Desktop softphone via TCP or WSS/TLS transport',
    badge: 'Flutter Desktop',
    prerequisites: [
      'Flutter 3.47.7 with Linux/Windows/macOS desktop toolchain enabled',
      'PBX transport configured for TCP or WSS (sip_ua does not support raw UDP)',
    ],
    steps: [
      {
        title: 'Create debug fixture & run desktop app',
        note: 'dev_account.json is gitignored and only loaded in debug mode (kDebugMode). Use transport "tcp" or "tls" (wss) on desktop.',
        command: `cd apps/phone
cp config/dev_account.json.example config/dev_account.json
# Edit dev_account.json: set "transport": "tcp" (or "tls") and your PBX host/credentials
flutter pub get
flutter run -d linux`,
      },
    ],
  },
  {
    id: 'remote-vpn',
    label: '5. Remote Access, TLS & Backups',
    subtitle: 'Secure off-LAN access over WireGuard + SIP TLS + Caddy HTTPS',
    badge: 'Production Hardening',
    prerequisites: [
      'WireGuard or Tailscale VPN on the Ubuntu PBX host',
      'TLS certificates for Asterisk (port 5061) and Caddy reverse proxy for calld',
    ],
    steps: [
      {
        title: 'Lock down host firewall (LAN + WireGuard only)',
        note: 'Never port-forward SIP 5060, RTP, ARI 8088, AMI 5038, or SQLite on your router.',
        command: `sudo ufw allow from 192.168.0.0/16 to any port 5060 proto udp
sudo ufw allow from 192.168.0.0/16 to any port 10000:10100 proto udp
sudo ufw allow 51820/udp   # WireGuard peers only`,
      },
      {
        title: 'Terminate HTTPS for calld & enable SIP TLS/SRTP',
        note: 'Keep BIND_ADDR=127.0.0.1:8090 in calld and proxy via Caddy; set SIP_TRANSPORT=tls, SIP_PORT=5061, and media_encryption=sdes or dtls on Asterisk.',
        command: `# Caddyfile (VPN-only reverse proxy)
your.vpn.host {
  reverse_proxy 127.0.0.1:8090
}`,
      },
      {
        title: 'Run encrypted backup & restore drill',
        note: 'Archives deploy/asterisk/data and services/calld/calld.db with AES-256-CBC + PBKDF2.',
        command: `BACKUP_PASS="strong-passphrase" ./deploy/remote-access/backup.sh
# Restore drill:
BACKUP_PASS="strong-passphrase" ./deploy/remote-access/restore.sh /tmp/family-sip-backup-YYYYMMDD.tar.gz.enc`,
      },
    ],
  },
];

export const CALLD_ENV_VARS: EnvVarEntry[] = [
  { name: 'DATABASE_URL', defaultVal: 'sqlite:./calld.db?mode=rwc', description: 'Control-plane SQLite DB path.' },
  { name: 'REALTIME_DB_PATH', defaultVal: './realtime.sqlite3', description: 'Path to Asterisk realtime SQLite DB.' },
  { name: 'ARI_URL', defaultVal: 'http://127.0.0.1:8088/ari', description: 'Asterisk REST Interface base URL.' },
  { name: 'ARI_USER / ARI_PASSWORD', defaultVal: 'calld / changeme', description: 'ARI credentials matching ari.conf.' },
  { name: 'AMI_HOST / AMI_PORT / AMI_USER / AMI_SECRET', defaultVal: '127.0.0.1 / 5038 / calld / changeme-ami', description: 'AMI TCP endpoint for AstDB sync.' },
  { name: 'BIND_ADDR', defaultVal: '127.0.0.1:8090', description: 'HTTP & WebSocket bind address.' },
  { name: 'BOOTSTRAP_ADMIN_USER / _PASSWORD', defaultVal: 'admin / changeme-admin', description: 'First-boot admin seeded when users table is empty.' },
  { name: 'SIP_PUBLIC_HOST / SIP_PORT / SIP_TRANSPORT', defaultVal: 'None / 5060 / udp', description: 'Server hints returned with extension credentials.' },
  { name: 'CDR_DB_PATH', defaultVal: 'None', description: 'Optional Asterisk cdr.sqlite3 path for 120s backfill.' },
  { name: 'CORS_ALLOWED_ORIGINS', defaultVal: '(empty)', description: 'Comma-separated allowed browser origins (* for permissive).' },
  { name: 'ALLOW_DEFAULT_SECRETS', defaultVal: 'false', description: 'Refuses non-loopback binds with default secrets unless true.' },
];

export const ASTERISK_ENV_VARS: EnvVarEntry[] = [
  { name: 'EXTERNAL_IP', defaultVal: '192.168.1.10', description: 'LAN/VPN IP advertised by Asterisk in SDP payloads.' },
  { name: 'SIP_BIND / CALLD_BIND', defaultVal: '0.0.0.0 / 127.0.0.1', description: 'Host bind interfaces in docker-compose.yml.' },
  { name: 'RTP_START / RTP_END', defaultVal: '10000 / 10100', description: 'UDP media port range (matches rtp.conf).' },
  { name: 'EXT_1001_PASSWORD / EXT_1002_PASSWORD', defaultVal: 'change-me-*', description: 'Initial PJSIP passwords seeded by seed-extensions.sh.' },
];

export const API_ENDPOINTS: ApiEndpoint[] = [
  { method: 'GET', path: '/health', auth: 'Public', category: 'Auth & Self', description: 'Liveness probe returning {"status": "ok"}.' },
  { method: 'POST', path: '/api/v1/auth/login', auth: 'Public', category: 'Auth & Self', description: 'Argon2 login returning 7-day Bearer token (>10 fails/min rate-limited).' },
  { method: 'POST', path: '/api/v1/auth/logout', auth: 'Bearer', category: 'Auth & Self', description: 'Revokes the current session token.' },
  { method: 'GET', path: '/api/v1/me', auth: 'Bearer', category: 'Auth & Self', description: 'Returns authenticated User profile and role.' },
  { method: 'POST', path: '/api/v1/me/password', auth: 'Bearer', category: 'Auth & Self', description: 'Updates password (min 8 chars) and revokes all other sessions.' },
  { method: 'GET', path: '/api/v1/me/state', auth: 'Bearer', category: 'Auth & Self', description: 'Returns bound extension DND, forwarding, and household_role.' },
  { method: 'POST', path: '/api/v1/me/dnd', auth: 'Bearer', category: 'Auth & Self', description: 'Toggles Do Not Disturb and syncs family/dnd/<ext> via AMI.' },
  { method: 'POST', path: '/api/v1/me/forward', auth: 'Bearer', category: 'Auth & Self', description: 'Configures off/always forwarding with destination policy validation.' },
  { method: 'GET', path: '/api/v1/extensions', auth: 'Bearer', category: 'Extensions & Users', description: 'Lists all extensions (admin) or only the caller’s bound extension.' },
  { method: 'POST', path: '/api/v1/extensions', auth: 'Admin', category: 'Extensions & Users', description: 'Provisions 4-digit extension, generates 24-char secret, updates PJSIP realtime DB.' },
  { method: 'POST', path: '/api/v1/extensions/{id}/enable | disable', auth: 'Admin', category: 'Extensions & Users', description: 'Adds or removes PJSIP realtime entries and updates extension status.' },
  { method: 'DELETE', path: '/api/v1/extensions/{id}', auth: 'Admin', category: 'Extensions & Users', description: 'Disables PJSIP realtime entries, unbinds users, and deletes extension.' },
  { method: 'GET', path: '/api/v1/extensions/{id}/credentials', auth: 'Owner / Admin', category: 'Extensions & Users', description: 'Delivers extension SIP secret and server connection hints.' },
  { method: 'POST', path: '/api/v1/extensions/{id}/role', auth: 'Admin', category: 'Extensions & Users', description: 'Assigns household_role (parent, child, guest) and syncs AstDB.' },
  { method: 'GET', path: '/api/v1/users | POST /api/v1/users | DELETE /api/v1/users/{id}', auth: 'Admin', category: 'Extensions & Users', description: 'Manages member accounts and purges deleted user sessions.' },
  { method: 'GET', path: '/api/v1/house | POST /api/v1/house', auth: 'Bearer', category: 'Policy, Directory & Telemetry', description: 'Reads or updates household mode (Admin required for POST) and broadcasts WS event.' },
  { method: 'GET', path: '/api/v1/contacts | POST | DELETE /{id}', auth: 'Bearer', category: 'Policy, Directory & Telemetry', description: 'Shared household directory with dialplan destination validation.' },
  { method: 'GET', path: '/api/v1/presence', auth: 'Bearer', category: 'Policy, Directory & Telemetry', description: 'Queries Asterisk realtime ps_contacts for live SIP registration state.' },
  { method: 'GET', path: '/api/v1/calls/history', auth: 'Bearer', category: 'Policy, Directory & Telemetry', description: 'Returns reconciled ARI/CDR call records (limit up to 200).' },
  { method: 'POST', path: '/api/v1/calls/transfer', auth: 'Bearer', category: 'Policy, Directory & Telemetry', description: 'Policy-validates blind transfer targets and writes audit log.' },
  { method: 'GET', path: '/api/v1/recording/policy | POST', auth: 'Admin', category: 'Policy, Directory & Telemetry', description: 'Reads or toggles opt-in MixMonitor call recording policy in AstDB.' },
  { method: 'GET', path: '/api/v1/audit', auth: 'Admin', category: 'Policy, Directory & Telemetry', description: 'Returns the latest 100 security and provisioning audit events.' },
  { method: 'WS', path: '/api/v1/ws', auth: 'Bearer', category: 'Policy, Directory & Telemetry', description: 'Real-time WebSocket stream: house_mode to all users, ARI call events to admins only.' },
];
