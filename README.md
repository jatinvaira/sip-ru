# Family SIP Platform

[![CI](https://github.com/jatinvaira/sip-ru/actions/workflows/ci.yml/badge.svg)](https://github.com/jatinvaira/sip-ru/actions/workflows/ci.yml)
[![Release](https://github.com/jatinvaira/sip-ru/actions/workflows/release.yml/badge.svg)](https://github.com/jatinvaira/sip-ru/actions/workflows/release.yml)
[![npm](https://img.shields.io/npm/v/%40jatinvaira%2Ffamily-sip?label=npm)](https://www.npmjs.com/package/@jatinvaira/family-sip)
[![PyPI](https://img.shields.io/pypi/v/family-sip-cli?label=PyPI)](https://pypi.org/project/family-sip-cli/)
[![crates.io](https://img.shields.io/crates/v/family-sip-calld?label=crates.io)](https://crates.io/crates/family-sip-calld)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Rust](https://img.shields.io/badge/Rust-Axum%20%2B%20SQLx-orange)
![Flutter](https://img.shields.io/badge/Flutter-Android%20%2B%20Desktop-02569B)
![Asterisk](https://img.shields.io/badge/Asterisk-20%20PJSIP-red)

A self-hosted, LAN/VPN-first private household VoIP and telephony platform. It pairs a **Dockerized Asterisk 20 PBX**, a **Rust (`Axum`/`Tokio`/`SQLx`) control plane (`calld`)**, and a **Flutter softphone** with a native Android Linphone SDK engine.

---

## Table of Contents

- [Why & Design Philosophy](#why--design-philosophy)
- [System Architecture](#system-architecture)
- [Core Workflows](#core-workflows)
- [Household Policy Matrix](#household-policy-matrix)
- [Dialplan & Special Extensions](#dialplan--special-extensions)
- [Client Architecture & Screens](#client-architecture--screens)
- [Data & Persistence Model](#data--persistence-model)
- [Repository Layout](#repository-layout)
- [Quick Start](#quick-start)
- [Configuration Reference](#configuration-reference)
- [Operations, Security & Troubleshooting](#operations-security--troubleshooting)
- [Testing & CI](#testing--ci)
- [License & Attribution](#license--attribution)

---

## Why & Design Philosophy

Most home/lab VoIP setups either expose raw PBX admin panels directly or require manually typing long SIP passwords into generic third-party softphones on every family device. **Family SIP** solves this with three design boundaries:

1. **Control plane / media plane split:** Asterisk handles SIP signaling, RTP media (`opus`, `ulaw`, `alaw`), `ConfBridge`, voicemail, and `MixMonitor` recording. Rust `calld` owns user authentication, RBAC, extension lifecycle, call history reconciliation, and policy orchestration—communicating with Asterisk over private **PJSIP Realtime SQLite**, **ARI WebSocket**, and **AMI TCP** inside an isolated Docker network.
2. **Zero-touch client provisioning:** Family members log in with an app username/password (`Admin` or `Member`), and the app fetches extension SIP credentials and transport hints automatically from `calld`. An **External SIP** login profile is also built in for standalone PBXs without `calld`.
3. **Engine-agnostic Dart SIP layer:** The UI consumes a single `SipController` interface ([`packages/sip_controller`](packages/sip_controller)) backed by **Linphone** on Android (native UDP/RTP) and **`sip_ua`** on desktop (TCP/WSS/WebRTC).
4. **LAN/VPN-first security:** SIP `5060`, RTP `10000–10100`, ARI `8088`, AMI `5038`, and SQLite are never intended for public WAN exposure. Remote access runs over WireGuard/Tailscale + SIP TLS/SRTP + HTTPS reverse proxy.

---

## System Architecture

```mermaid
flowchart LR
    Phone["Flutter Softphone<br/>(apps/phone)"]
    Ctrl["SipController Abstraction<br/>(packages/sip_controller)"]
    LP["Linphone Native Plugin<br/>(Android UDP/TCP/TLS + RTP)"]
    SUA["sip_ua Engine<br/>(Desktop TCP / WSS)"]
    Calld["Rust Control Plane (calld)<br/>Axum + Tokio + SQLx"]
    Ast["Asterisk 20 PBX<br/>PJSIP Realtime + Dialplan"]
    RT[("realtime.sqlite3<br/>ps_endpoints / ps_auths / ps_aors")]
    CDR[("cdr.sqlite3<br/>Asterisk CDR")]
    AppDB[("calld.db<br/>Users, Sessions, Policy, History")]

    Phone --> Ctrl
    Ctrl -->|Android| LP
    Ctrl -->|Linux / Desktop| SUA
    LP -- "SIP / RTP (5060, 10000-10100)" --> Ast
    SUA -- "SIP (TCP / WSS)" --> Ast
    Phone -- "HTTPS/HTTP REST + /api/v1/ws" --> Calld
    Calld -- "ARI WebSocket (8088)" --> Ast
    Calld -- "AMI TCP / AstDB (5038)" --> Ast
    Calld <--> AppDB
    Calld --> RT
    Ast <--> RT
    Ast --> CDR
    Calld -. "120s backfill" .-> CDR
```

---

## Core Workflows

### 1. Zero-Touch Extension Provisioning & Family Login

```mermaid
sequenceDiagram
    actor Admin
    actor Member
    participant App as Flutter App
    participant Calld as Rust calld
    participant RT as realtime.sqlite3
    participant Ast as Asterisk PJSIP

    Admin->>App: Create extension 1003 + member account
    App->>Calld: POST /api/v1/extensions (Bearer admin)
    Calld->>Calld: Generate 24-char SIP secret (OsRng)
    Calld->>RT: Write ps_aors (max_contacts=5), ps_auths, ps_endpoints
    Calld->>RT: Verify endpoint visibility
    Calld-->>App: 200 OK (extension active)

    Member->>App: Sign in with calld username/password
    App->>Calld: POST /api/v1/auth/login (Argon2id verify)
    Calld-->>App: 7-day Bearer token + User (extension_id=1003)
    App->>Calld: GET /api/v1/extensions/1003/credentials
    Calld-->>App: SIP secret + domain/port/transport hints
    App->>Ast: SIP REGISTER (up to 5 concurrent devices)
```

### 2. Policy Enforcement & Real-Time Call Telemetry

```mermaid
sequenceDiagram
    participant App as Phone App (Admin / Member)
    participant Calld as Rust calld
    participant AMI as Asterisk AMI (AstDB)
    participant Ast as Asterisk [internal]
    participant ARI as Asterisk ARI WS

    App->>Calld: POST /api/v1/house {"mode": "bedtime"}
    Calld->>Calld: Update extension DND by household_role
    Calld->>AMI: Sync family/mode, family/dnd/*, family/role/*
    Calld-->>App: WS broadcast {"type": "house_mode", "mode": "bedtime"}

    Ast->>Ast: Incoming call -> read DB(family/mode, role, fwd, dnd)
    Ast-->>ARI: ChannelCreated / ChannelStateChange / ChannelDestroyed
    ARI->>Calld: Reconcile call_records (ringing -> answered -> duration)
    Calld-->>App: WS call telemetry (admin sessions only)
```

---

## Household Policy Matrix

House modes are managed via [`HouseScreen`](apps/phone/lib/screens/house_screen.dart) (`POST /api/v1/house`) and synced to Asterisk AstDB (`family/mode`, `family/dnd/<ext>`, `family/fwd/<ext>`, `family/fwddest/<ext>`, `family/role/<ext>`) for enforcement in [`extensions.conf`](deploy/asterisk/asterisk/etc/extensions.conf):

| House Mode | `parent` Extensions | `child` Extensions | `guest` Extensions | Notes |
|------------|---------------------|--------------------|--------------------|-------|
| `normal` | Ring normally | Ring normally | Ring normally | Resets DND (`0`) and forwarding (`off`) for all extensions. |
| `dinner` | DND → Voicemail | DND → Voicemail | DND → Voicemail | Quiets the entire household. |
| `school` | Ring normally | DND → Voicemail | Ring normally | `child` callers dialing non-`parent` `1XXX` extensions are blocked (`vm-unavailable`). |
| `bedtime` | Ring normally | DND → Voicemail | DND → Voicemail | Only `parent` lines ring; `child` callers may only call `parent` extensions. |
| `away` | Forward (`always`) | Forward (`always`) | Forward (`always`) | Forwards all lines to `away_destination` (falls back to voicemail). |
| `emergency` | Ring normally | Ring normally | Ring normally | Clears all DND and forwarding immediately. |

> Explicit per-extension forwarding (`forward_mode = always`) takes precedence over `dnd = 1` in `[internal]`.

---

## Dialplan & Special Extensions

Defined in [`deploy/asterisk/asterisk/etc/extensions.conf`](deploy/asterisk/asterisk/etc/extensions.conf):

| Pattern / Code | Function | Details |
|----------------|----------|---------|
| `_1XXX` | Internal extensions | Policy-checked routing (`school`/`bedtime` role guard → `forward` → `dnd` → optional `MixMonitor` WAV recording → `Dial(PJSIP/..., 30)` → busy/unavailable voicemail). |
| `8000` | Whole-house ring group | Simultaneously rings `PJSIP/1001&PJSIP/1002` for 45s, then falls back to `1001@default` voicemail. |
| `8001` | Intercom / house page | Auto-answer page (`Page(PJSIP/1001&PJSIP/1002,di,120)`) using `ulaw`. |
| `9000` | Conference bridge | Joins `ConfBridge(9000)`. |
| `*97` | Voicemail box | Opens `VoiceMailMain(${CALLERID(num)}@default)` for the caller's extension. |
| `_*8XXXX` | Directed call pickup | Picks up a ringing internal channel via `PickupChan(PJSIP/${EXTEN:2})`. |

Transfer and forwarding targets in `calld` are policy-validated (`validate_transfer_destination`) to allow only 4-digit internal extensions, `8000`, `9000`, and `*97`.

---

## Client Architecture & Screens

The Flutter client ([`apps/phone`](apps/phone)) wraps registration, call-waiting state, and WebSocket event syncing inside `PhoneSession` ([`phone_session.dart`](apps/phone/lib/phone_session.dart)):

| Screen | Purpose |
|--------|---------|
| [`LoginScreen`](apps/phone/lib/screens/login_screen.dart) | Dual-profile login (**Family PBX** via `calld` auto-provisioning or **External SIP** direct registration). |
| [`DialScreen`](apps/phone/lib/screens/dial_screen.dart) | Numeric dialpad, quick-call actions, and call initiation. |
| [`HouseScreen`](apps/phone/lib/screens/house_screen.dart) | House mode switcher, one-tap intercom (`8001`) / ring group (`8000`), and per-extension household role assignment (`parent`/`child`/`guest`). |
| [`ContactsScreen`](apps/phone/lib/screens/contacts_screen.dart) | Shared household directory synced with `calld` (`/api/v1/contacts`). |
| [`HistoryScreen`](apps/phone/lib/screens/history_screen.dart) | Call history synced from `calld` (`/api/v1/calls/history`), scoped by user extension (or all calls for admins). |
| [`PresenceScreen`](apps/phone/lib/screens/presence_screen.dart) | Live BLF registration status queried from Asterisk `ps_contacts` (`/api/v1/presence`). |
| [`AdminExtensionsScreen`](apps/phone/lib/screens/admin_extensions_screen.dart) | Admin-only tab to create/enable/disable/delete 4-digit extensions and manage member user accounts. |
| [`SettingsScreen`](apps/phone/lib/screens/settings_screen.dart) | Per-user DND, call forwarding, voicemail/conference shortcuts, opt-in recording toggle (admin), password change, and logout. |
| [`InCallScreen`](apps/phone/lib/screens/in_call_screen.dart) | Animated incoming/active call UI with elapsed timer, mute, speaker routing, hold/resume, DTMF keypad, call-waiting banner, and blind `REFER` transfer sheet. |

### SIP Engine Matrix

| Platform | Engine (`SipController`) | Transports | Capabilities |
|----------|--------------------------|------------|--------------|
| **Android** | `LinphoneAndroidController` via [`linphone_flutter_plugin`](packages/linphone_flutter_plugin) | `udp`, `tcp`, `tls` | Full RTP audio, native incoming call notification, runtime mic/Bluetooth/notification permissions, audio route enumeration, hold, DTMF, blind `REFER`. |
| **Linux / Desktop** | `SipUaController` (`sip_ua` + `flutter_webrtc`) | `tcp`, `tls` (`wss`) | Voice-only SIP/WebRTC calling, mute, hold, DTMF, blind `REFER`. **UDP is explicitly rejected** (`UnsupportedError`) because `sip_ua` has no UDP transport. |

---

## Data & Persistence Model

- **`calld.db` (SQLite, initialized by [`db.rs`](services/calld/src/db.rs)):**
  - `users` — UUID, unique `username`, Argon2 password hash, `role` (`admin` \| `member`), `extension_id`
  - `sessions` — revocable 7-day Bearer tokens (`expires_at`, `revoked`)
  - `extensions` — `id`, `display_name`, `sip_secret`, `status` (`pending`/`active`/`failed`/`disabled`), `forward_mode`, `forward_destination`, `dnd`, `household_role`
  - `contacts` — shared directory (`name`, `extension_id`)
  - `call_records` — reconciled from ARI events + Asterisk CDR (`unique_id`, `caller`, `callee`, `started_at`, `answered_at`, `ended_at`, `disposition`, `duration_secs`)
  - `audit_events` — login successes/failures (used for brute-force rate limiting), extension/user mutations, transfers, house mode changes
  - `recording_policy` & `house_settings` — singleton configuration rows
- **`realtime.sqlite3` (Asterisk Sorcery via [`sorcery.conf`](deploy/asterisk/asterisk/etc/sorcery.conf) & [`extconfig.conf`](deploy/asterisk/asterisk/etc/extconfig.conf)):**
  - `ps_aors` (`max_contacts = 5`, `remove_existing = 'no'`), `ps_auths` (`digest`), `ps_endpoints` (`context = 'internal'`, `disallow = 'all'`, `allow = 'opus,ulaw,alaw'`, `direct_media = 'no'`), and live `ps_contacts` registrations.
- **`AccountStorage` (Client via `flutter_secure_storage`):**
  - Separates non-sensitive metadata (`account_json_v2`, `login_prefs_v1`) from secrets (`account_secrets_v1`: `sip_password`, `calld_token`, `calld_password`). Debug-only auto-login fixtures (`apps/phone/config/dev_account.json`) are strictly gated by `kDebugMode`.

---

## Repository Layout

```text
.
├── .github/workflows/
│   ├── ci.yml                    # Rust (fmt, clippy, test), Flutter (analyze, test) & Web CI
│   └── release.yml               # Multi-platform release (GitHub Releases, GHCR, npm, crates.io, PyPI)
├── apps/
│   ├── phone/                    # Flutter softphone UI, PhoneSession, Android Gradle/manifest
│   └── web/                      # Vercel-deployable landing page & interactive docs
├── deploy/
│   ├── asterisk/                 # Docker Compose PBX, Asterisk configs, realtime SQLite schema & seeder
│   └── remote-access/            # WireGuard, SIP TLS/SRTP notes, AES-256-CBC backup/restore scripts
├── docs/
│   ├── API.md                    # Full REST & WebSocket API reference for calld
│   └── DUAL_PROFILE.md           # Family PBX vs External SIP profile guide
├── packages/
│   ├── linphone_flutter_plugin/  # Native Android Linphone SDK bridge (MethodChannel / EventChannel)
│   ├── npm/                      # @jatinvaira/family-sip npm CLI wrapper for calld
│   ├── pypi/                     # family-sip-cli PyPI launcher for calld
│   └── sip_controller/           # Engine-agnostic SipController interface + Linphone/sip_ua engines
├── scripts/
│   ├── run-android.sh            # adb reverse + debug APK build/install/launch helper
│   └── test-stack.sh             # Live stack smoke test (UDP SIP OPTIONS + calld auth/provision check)
└── services/calld/               # Rust control plane (Axum, Tokio, SQLx, Argon2, ARI, AMI, CDR)
```

---

## Quick Start

### Install Published `calld` Packages & Binaries

Published automatically from release tags (`v*`) via [`.github/workflows/release.yml`](.github/workflows/release.yml):

| Channel | Package / Image | Install Command |
|---------|-----------------|-----------------|
| **npm** | [`@jatinvaira/family-sip`](https://www.npmjs.com/package/@jatinvaira/family-sip) | `npm install -g @jatinvaira/family-sip` |
| **PyPI** | [`family-sip-cli`](https://pypi.org/project/family-sip-cli/) | `pip install family-sip-cli` *(or `pipx` / `uvx`)* |
| **crates.io** | [`family-sip-calld`](https://crates.io/crates/family-sip-calld) | `cargo install family-sip-calld` |
| **GHCR Docker** | [`ghcr.io/jatinvaira/family-sip-calld`](https://github.com/jatinvaira/sip-ru/pkgs/container/family-sip-calld) | `docker pull ghcr.io/jatinvaira/family-sip-calld:latest` |
| **GitHub Releases** | `calld` (Linux/Windows) + `family-sip-android.apk` | [Download from Releases](https://github.com/jatinvaira/sip-ru/releases) |

Both the npm and PyPI packages expose `calld` and `family-sip` commands (downloading the matching prebuilt release binary on Linux/Windows x64).

### 1. Start the Asterisk PBX (`deploy/asterisk`)

```bash
cd deploy/asterisk
cp .env.example .env
# Edit .env: set EXTERNAL_IP (your host LAN IP), ARI_PASSWORD, AMI_SECRET, and extension passwords
# Ensure asterisk/etc/ari.conf and asterisk/etc/manager.conf match ARI_PASSWORD and AMI_SECRET
chmod +x scripts/seed-extensions.sh
./scripts/seed-extensions.sh
docker compose up -d
```

### 2. Start the `calld` Control Plane (`services/calld`)

```bash
cd services/calld
cp .env.example .env
# Edit .env: set strong ARI_PASSWORD, AMI_SECRET, BOOTSTRAP_ADMIN_PASSWORD, and SIP_PUBLIC_HOST
cargo run --release
```

*(Alternatively, `docker compose up -d` inside `deploy/asterisk` also builds and runs the containerized `calld` service on `127.0.0.1:8090`, or use the root `Makefile`: `make pbx-up`, `make pbx-seed`, `make calld-run`, `make test-stack`.)*

### 3. Run the Flutter Softphone (`apps/phone`)

```bash
# On Android over USB (forwards calld 8090 to the phone's 127.0.0.1:8090):
./scripts/run-android.sh

# Or manually on desktop (use TCP/TLS transport, as sip_ua does not support UDP):
cd apps/phone
cp config/dev_account.json.example config/dev_account.json
flutter pub get
flutter run -d linux
```

---

## Configuration Reference

### `services/calld/.env`

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `sqlite:./calld.db?mode=rwc` | Control-plane SQLite database path. |
| `REALTIME_DB_PATH` | `./realtime.sqlite3` | Path to Asterisk's `realtime.sqlite3` (shared volume in Docker). |
| `ARI_URL` | `http://127.0.0.1:8088/ari` | Asterisk REST Interface base URL (used for `/events` WebSocket). |
| `ARI_USER` / `ARI_PASSWORD` | `calld` / `changeme` | ARI credentials matching `ari.conf`. |
| `AMI_HOST` / `AMI_PORT` | `127.0.0.1` / `5038` | Asterisk Manager Interface endpoint for AstDB policy sync. |
| `AMI_USER` / `AMI_SECRET` | `calld` / `changeme-ami` | AMI credentials matching `manager.conf`. |
| `BIND_ADDR` | `127.0.0.1:8090` | HTTP/WebSocket listen address. |
| `BOOTSTRAP_ADMIN_USER` / `_PASSWORD` | `admin` / `changeme-admin` | Seeded on first boot when `users` is empty. |
| `SIP_PUBLIC_HOST` / `SIP_PORT` / `SIP_TRANSPORT` | `None` / `5060` / `udp` | Server hints returned with extension credentials. |
| `CDR_DB_PATH` | `None` | Optional path to Asterisk `cdr.sqlite3` for 120s history backfill. |
| `CORS_ALLOWED_ORIGINS` | *(empty)* | Comma-separated browser CORS origins (`*` for permissive; empty disables browser CORS). |
| `ALLOW_DEFAULT_SECRETS` | `false` | Safety guard: `calld` refuses to bind non-loopback addresses with default placeholder secrets unless `true`. |

### `deploy/asterisk/.env`

| Variable | Default | Description |
|----------|---------|-------------|
| `EXTERNAL_IP` | `192.168.1.10` | Host LAN/VPN IP advertised by Asterisk in SDP payloads. |
| `SIP_BIND` / `CALLD_BIND` | `0.0.0.0` / `127.0.0.1` | Host bind interfaces for SIP (`5060`) and `calld` (`8090`). |
| `RTP_START` / `RTP_END` | `10000` / `10100` | UDP media port range (must match `asterisk/etc/rtp.conf` and firewall). |
| `EXT_1001_PASSWORD` / `EXT_1002_PASSWORD` | *(placeholder)* | Passwords seeded into `realtime.sqlite3` by `seed-extensions.sh`. |

---

## Operations, Security & Troubleshooting

- **Host Firewall (`ufw`):**
  ```bash
  sudo ufw allow from 192.168.0.0/16 to any port 5060 proto udp
  sudo ufw allow from 192.168.0.0/16 to any port 10000:10100 proto udp
  ```
- **Encrypted Backups ([`backup.sh`](deploy/remote-access/backup.sh) / [`restore.sh`](deploy/remote-access/restore.sh)):**
  ```bash
  BACKUP_PASS="your-strong-passphrase" ./deploy/remote-access/backup.sh
  BACKUP_PASS="your-strong-passphrase" ./deploy/remote-access/restore.sh /tmp/family-sip-backup-YYYYMMDD.tar.gz.enc
  ```
- **Android Release Signing & Network Policy:**
  - Release builds enforce HTTPS via [`network_security_config.xml`](apps/phone/android/app/src/main/res/xml/network_security_config.xml) (cleartext HTTP is permitted for `localhost`/`127.0.0.1` only in release, and enabled globally in debug builds).
  - Add `apps/phone/android/key.properties` (gitignored) to sign release APKs; otherwise `build.gradle.kts` falls back to debug signing.
- **Common Issues:**
  - *`calld` refuses to start on `0.0.0.0:8090`:* Rotate `ARI_PASSWORD`, `AMI_SECRET`, and `BOOTSTRAP_ADMIN_PASSWORD` in `.env` away from placeholder defaults.
  - *Desktop client throws `UnsupportedError` on UDP:* Switch transport to `tcp` or `tls` (`wss`) on desktop, or run the Android build for UDP PBXs.
  - *Connected call with no audio / one-way audio:* Verify `EXTERNAL_IP` in `deploy/asterisk/.env` matches the host IP reachable by phones and UDP `10000–10100` is open on the LAN/VPN.

See [SECURITY.md](SECURITY.md), [docs/API.md](docs/API.md), and [deploy/remote-access/README.md](deploy/remote-access/README.md) for more details.

---

## Testing & CI

Automated checks run on every push/PR to `main` via [`.github/workflows/ci.yml`](.github/workflows/ci.yml):

```bash
# Rust control plane (fmt, clippy, unit + HTTP router integration tests)
cd services/calld
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test

# Dart sip_controller & Flutter phone app
cd ../../packages/sip_controller && flutter analyze && flutter test
cd ../../apps/phone && flutter analyze && flutter test

# Live stack smoke test (optional: set FAMILY_PBX_IP for UDP SIP OPTIONS probe)
cd ../.. && ./scripts/test-stack.sh
```

---

## License & Attribution

- Root repository: [MIT License](LICENSE).
- Bundled native Android plugin in [`packages/linphone_flutter_plugin`](packages/linphone_flutter_plugin): upstream [MIT License](packages/linphone_flutter_plugin/LICENSE).
