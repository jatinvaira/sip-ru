# Security Policy

## Threat Model & Deployment Boundaries

Family SIP is designed for **private LAN or VPN-tunneled households**. Never expose raw SIP (`5060`), RTP (`10000-10100`), Asterisk ARI (`8088`), Asterisk AMI (`5038`), or SQLite files to the public internet.

- **Network isolation:** Keep Asterisk ARI and AMI bound to the internal `sip_internal` Docker network. Bind `calld` (`8090`) to `127.0.0.1` behind a TLS-terminating reverse proxy (e.g. Caddy) when accessed over WireGuard/Tailscale.
- **Secrets:** Replace all placeholder values in `deploy/asterisk/.env`, `deploy/asterisk/asterisk/etc/ari.conf`, `deploy/asterisk/asterisk/etc/manager.conf`, and `services/calld/.env` before starting services. `calld` refuses to bind non-loopback addresses when placeholder secrets are active unless `ALLOW_DEFAULT_SECRETS=true` is explicitly set for local development.
- **Transport security:** Use WireGuard + SIP TLS (`5061`) + SRTP (`media_encryption=sdes` or `dtls`) for any remote access (see [deploy/remote-access/README.md](deploy/remote-access/README.md)).
- **Android release builds:** Release APKs enforce HTTPS via `network_security_config.xml` (cleartext is only permitted for `localhost`/`127.0.0.1`). Provide your own `key.properties` keystore for release signing.

## Reporting a Vulnerability

Please open a private security advisory on GitHub or contact the repository maintainer before disclosing security issues publicly.
