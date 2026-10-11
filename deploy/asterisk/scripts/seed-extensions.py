#!/usr/bin/env python3
"""Seed PJSIP realtime DB (no sqlite3 CLI required)."""
from __future__ import annotations

import os
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB = ROOT / "data" / "realtime.sqlite3"
SCHEMA = ROOT / "scripts" / "schema-realtime.sql"


def load_env() -> None:
    env_path = ROOT / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip())


def seed_ext(conn: sqlite3.Connection, ext_id: str, password: str) -> None:
    conn.execute("DELETE FROM ps_endpoints WHERE id=?", (ext_id,))
    conn.execute("DELETE FROM ps_auths WHERE id=?", (ext_id,))
    conn.execute("DELETE FROM ps_aors WHERE id=?", (ext_id,))
    conn.execute(
        "INSERT INTO ps_aors (id, max_contacts, remove_existing) VALUES (?, 3, 'yes')",
        (ext_id,),
    )
    conn.execute(
        "INSERT INTO ps_auths (id, auth_type, password, username) VALUES (?, 'digest', ?, ?)",
        (ext_id, password, ext_id),
    )
    conn.execute(
        """
        INSERT INTO ps_endpoints (id, transport, aors, auth, context, disallow, allow)
        VALUES (?, 'transport-udp', ?, ?, 'internal', 'all', 'opus,ulaw,alaw')
        """,
        (ext_id, ext_id, ext_id),
    )


def main() -> None:
    load_env()
    DB.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB)
    conn.executescript(SCHEMA.read_text())
    p1 = os.environ.get("EXT_1001_PASSWORD", "changeme1001")
    p2 = os.environ.get("EXT_1002_PASSWORD", "changeme1002")
    seed_ext(conn, "1001", p1)
    seed_ext(conn, "1002", p2)
    conn.commit()
    conn.close()
    print(f"Seeded 1001/1002 in {DB}")


if __name__ == "__main__":
    main()
