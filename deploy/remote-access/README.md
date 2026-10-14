# Remote access (Milestone 5)

Do **not** expose SIP `5060`, RTP, ARI `8088`, or SQLite to the public internet.

## Recommended path

1. Deploy WireGuard (or Tailscale) on the Ubuntu PBX host.
2. Family phones join the VPN; they receive routes to the home LAN.
3. Enable SIP TLS and SRTP on Asterisk; test one remote handset end-to-end.
4. Serve `calld` over HTTPS with a valid certificate (reverse proxy on the host, still VPN-only or LAN-only).

## Checklist

- [ ] VPN authentication required before any SIP or API traffic
- [ ] `BIND_ADDR` not `0.0.0.0` without TLS termination (use `127.0.0.1:8090` + reverse proxy)
- [ ] Encrypted backup: `BACKUP_PASS=secret ./backup.sh` then `./restore.sh` drill — see [backup.sh](backup.sh)
- [ ] SIP TLS/SRTP: [tls-sip-notes.md](tls-sip-notes.md)
- [ ] Credential rotation procedure documented

## Firewall

Allow UDP `51820` (WireGuard) from known peers only. Deny inbound `5060` from WAN.
