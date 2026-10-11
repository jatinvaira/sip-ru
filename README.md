# Family SIP platform

Private family telephony: Flutter clients, Rust `calld` control plane, Asterisk PBX.

## Layout

| Path | Role |
|------|------|
| [`deploy/asterisk`](deploy/asterisk) | Docker Compose PBX, PJSIP realtime SQLite, private ARI |
| [`services/calld`](services/calld) | Authenticated API, provisioning, ARI events, CDR |
| [`packages/sip_controller`](packages/sip_controller) | Dart `SipController` API and engines |
| [`apps/phone`](apps/phone) | Flutter softphone UI |

## Quick start (PBX)

```bash
cd deploy/asterisk
cp .env.example .env
# Edit .env: set ARI_PASSWORD and extension secrets
docker compose up -d
```

Register two stock softphones as extensions `1001` and `1002` (credentials from `.env`), then call between them on the LAN.

## Control plane

```bash
cd services/calld
cp .env.example .env
cargo run
```

Default admin (change in production): see `services/calld/.env.example`.

## Phone app

```bash
cd apps/phone
cp config/dev_account.json.example config/dev_account.json
flutter pub get
flutter run -d linux   # or windows / android
```

Debug SIP account fixture is gitignored; use your LAN PBX or the known-good external account in the example file.

## Security

- Do not publish ARI or SQLite to the internet.
- SIP UDP on the LAN is for milestone 1 only; use VPN + TLS/SRTP for remote access (milestone 5).
- Rotate any credentials that were shared outside the household.
