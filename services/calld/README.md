# `family-sip-calld` (`calld`)

Rust (`Axum` / `Tokio` / `SQLx`) control plane for the [Family SIP Platform](https://github.com/jatinvaira/sip-ru).

## Features

- Argon2id authentication, 7-day revocable Bearer tokens, and login brute-force rate limiting
- Zero-touch Asterisk PJSIP realtime provisioning (`ps_aors`, `ps_auths`, `ps_endpoints`)
- Real-time Asterisk ARI WebSocket listener + 120s CDR SQLite backfill
- Async AMI TCP synchronization of household modes (`normal`, `dinner`, `school`, `bedtime`, `away`, `emergency`), DND, forwarding, and roles into AstDB
- Privacy-scoped WebSocket telemetry stream (`/api/v1/ws`) and non-loopback default-secret guard

## Install

```bash
cargo install family-sip-calld
```

See the [repository README](https://github.com/jatinvaira/sip-ru/blob/main/README.md) and [API reference](https://github.com/jatinvaira/sip-ru/blob/main/docs/API.md) for configuration and Asterisk setup.
