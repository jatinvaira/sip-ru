# Asterisk deployment (Milestone 1)

## Prerequisites

- Docker and Docker Compose
- `sqlite3` CLI for seeding realtime PJSIP tables
- Host firewall: allow UDP/TCP `5060` and UDP `10000-10100` **only from your home subnet**

## Setup

```bash
cp .env.example .env
# Set EXTERNAL_IP to this host's LAN address
# Set strong ARI_PASSWORD, AMI_SECRET, EXT_1001_PASSWORD, EXT_1002_PASSWORD
# Match the same ARI_PASSWORD / AMI_SECRET in asterisk/etc/ari.conf and manager.conf

chmod +x scripts/seed-extensions.sh
./scripts/seed-extensions.sh

docker compose up -d
```

`calld` listens on `127.0.0.1:8090` by default. Asterisk ARI is **not** published on the host.

## Verify (stock softphone)

1. Register extension `1001` / password from `.env` to `udp://<EXTERNAL_IP>:5060`
2. Register `1002` on another device
3. Call `1002` from `1001` and confirm two-way audio

## Acceptance

- Bidirectional internal call works
- No router port-forward for 5060/8088 to the internet
- Dialplan `[internal]` only allows `_1XXX` patterns

## Firewall example (ufw)

```bash
sudo ufw allow from 192.168.0.0/16 to any port 5060 proto udp
sudo ufw allow from 192.168.0.0/16 to any port 10000:10100 proto udp
```

Adjust subnet to match your LAN.

## Family phone app

See [docs/DUAL_PROFILE.md](../../docs/DUAL_PROFILE.md) for calld + automatic SIP provisioning vs external PBX.

Quick stack test from repo root (calld running locally):

```bash
make test-stack
```

Set `FAMILY_PBX_IP` to your `EXTERNAL_IP` to include a UDP OPTIONS probe against the local Asterisk instance.
