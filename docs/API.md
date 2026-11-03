# `calld` REST & WebSocket API Reference

Base URL: `http://127.0.0.1:8090` (or `https://<vpn-host>` behind a reverse proxy).
Authenticated endpoints require `Authorization: Bearer <token>`.

## Health & Authentication

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/health` | None | Returns `{"status": "ok"}`. |
| `POST` | `/api/v1/auth/login` | None | Login with `{"username", "password"}`; returns `{"token", "user"}`. Rate-limited to 10 failed attempts/min per username. |
| `POST` | `/api/v1/auth/logout` | Bearer | Revokes the active session token (`204`). |
| `GET` | `/api/v1/me` | Bearer | Returns the authenticated `User`. |
| `POST` | `/api/v1/me/password` | Bearer | Changes password (`{"current_password", "new_password"}`, min 8 chars) and revokes all other sessions (`204`). |
| `GET` | `/api/v1/me/state` | Bearer | Returns the caller's bound extension policy (`dnd`, `forward_mode`, `forward_destination`, `household_role`). |
| `POST` | `/api/v1/me/dnd` | Bearer | Updates Do Not Disturb (`{"enabled": true|false}`) and syncs to Asterisk AstDB via AMI (`204`). |
| `POST` | `/api/v1/me/forward` | Bearer | Sets forwarding (`{"mode": "off"|"always", "destination": "1002"}`) after policy check (`204`). |

## Extensions & Users

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/v1/extensions` | Bearer | Admins list all extensions; members see only their bound extension. |
| `POST` | `/api/v1/extensions` | Admin | Provisions a 4-digit extension (`{"id", "display_name", "owner_username"?}`), generates a 24-char SIP secret, writes PJSIP realtime tables, and returns `{"id", "sip_secret", "status"}`. |
| `POST` | `/api/v1/extensions/{id}/disable` | Admin | Removes extension from PJSIP realtime tables and marks it `disabled` (`204`). |
| `POST` | `/api/v1/extensions/{id}/enable` | Admin | Restores extension in PJSIP realtime tables and marks it `active` (`204`). |
| `DELETE` | `/api/v1/extensions/{id}` | Admin | Disables PJSIP realtime entries, unbinds users, and deletes the extension (`204`). |
| `GET` | `/api/v1/extensions/{id}/credentials` | Owner or Admin | Returns SIP credentials and server hints (`extension_id`, `password`, `domain`, `port`, `transport`). |
| `POST` | `/api/v1/extensions/{id}/role` | Admin | Sets `household_role` (`parent`, `child`, or `guest`) and syncs AstDB (`204`). |
| `GET` | `/api/v1/users` | Admin | Lists all user accounts. |
| `POST` | `/api/v1/users` | Admin | Creates a `member` user (`{"username", "password", "extension_id"?}`). |
| `DELETE` | `/api/v1/users/{id}` | Admin | Deletes another user and purges their sessions (`204`). |

## Household Policy, Directory, Calls & Events

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/v1/config/sip` | Bearer | Returns configured SIP server hints (`domain`, `port`, `transport`). |
| `GET` | `/api/v1/house` | Bearer | Returns current house mode (`normal`, `dinner`, `school`, `bedtime`, `away`, `emergency`) and `away_destination`. |
| `POST` | `/api/v1/house` | Admin | Updates house mode, adjusts per-role DND/forwarding, syncs AstDB, and broadcasts a `house_mode` WebSocket event (`204`). |
| `GET` | `/api/v1/contacts` | Bearer | Lists shared household directory entries. |
| `POST` | `/api/v1/contacts` | Bearer | Adds a contact (`{"name", "extension_id"}`) validated against dialplan policy (`201`). |
| `DELETE` | `/api/v1/contacts/{id}` | Bearer | Deletes a contact by UUID (`204`). |
| `GET` | `/api/v1/presence` | Bearer | Queries Asterisk realtime `ps_contacts` to report registration status per active extension. |
| `GET` | `/api/v1/calls/history` | Bearer | Returns call records (`?limit=50`, max `200`). Admins see all records; members see calls involving their extension. |
| `POST` | `/api/v1/calls/transfer` | Bearer | Policy-checks a blind transfer destination (`1XXX`, `8000`, `9000`, `*97`) and records an audit event. |
| `GET` | `/api/v1/recording/policy` | Admin | Reads opt-in call recording policy (`enabled`, `retention_days`, `storage_path`). |
| `POST` | `/api/v1/recording/policy` | Admin | Updates opt-in recording policy and syncs `family/recording` in AstDB (`204`). |
| `GET` | `/api/v1/audit` | Admin | Returns the latest 100 audit log entries. |
| `GET` | `/api/v1/ws` | Bearer (WS) | WebSocket event stream. Sends `{"type": "welcome", "user": ...}`, broadcasts `house_mode` updates to all clients, and forwards ARI call events to admin sessions only. |
