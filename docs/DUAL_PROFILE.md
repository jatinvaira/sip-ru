# Dual SIP profiles (family PBX + external)

## Profile A — Family PBX (recommended)

1. On the Ubuntu host: `make pbx-up && make pbx-seed`, then `make calld-run` with `REALTIME_DB_PATH` pointing at `deploy/asterisk/data/realtime.sqlite3` (see `services/calld/.env.example`).
2. In the phone app, choose **Family PBX** login:
   - **calld URL** — `http://127.0.0.1:8090` on device with `adb reverse tcp:8090 tcp:8090`, or `http://<LAN-IP>:8090` on LAN (bind calld appropriately).
   - **calld user / password** — admin or a member account with `extension_id` set.
   - **SIP server** — Asterisk LAN IP (same host as PBX), UDP `5060`.
3. SIP credentials are fetched from calld (`/api/v1/extensions/{id}/credentials`); members do not type SIP passwords.

Smoke on LAN: `1001` ↔ `1002`, ring group `8000`, conference `9000`, voicemail `*97`.

## Profile B — External PBX

Use **Advanced / external SIP** on the login screen (e.g. a standalone PBX at `192.168.1.50`). calld is optional; call history is primarily on-device (Linphone logs).

## Remote

Join VPN first, then use Profile A with LAN/VPN IP for SIP and `https://` calld URL. See [deploy/remote-access/README.md](../deploy/remote-access/README.md).

## Firewall

No WAN port-forward for SIP `5060`, RTP, ARI `8088`, or SQLite. UDP `5060` and RTP `10000-10100` only from the home subnet (or VPN).
