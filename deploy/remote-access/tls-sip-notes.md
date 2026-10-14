# SIP TLS + SRTP (remote path)

1. Generate certs for Asterisk (or use internal CA) and mount into the container.
2. Add `transport-tls` in PJSIP realtime (`ps_transports`) binding `0.0.0.0:5061` on the LAN/VPN interface only.
3. Set extension `media_encryption=sdes` or `dtls` per your Asterisk version policy.
4. In calld `.env`: `SIP_TRANSPORT=tls`, `SIP_PORT=5061`.
5. Phone app: Family login → Transport **tls**; calld URL `https://…` behind reverse proxy.

## calld HTTPS (Caddy example)

```
your.vpn.host {
  reverse_proxy 127.0.0.1:8090
}
```

Keep `BIND_ADDR=127.0.0.1:8090` on calld; expose only via TLS terminator on VPN.
