use sqlx::sqlite::{SqliteConnectOptions, SqlitePool, SqlitePoolOptions};
use std::str::FromStr;

pub async fn connect(database_url: &str) -> anyhow::Result<SqlitePool> {
    let url = database_url.strip_prefix("sqlite:").unwrap_or(database_url);
    let options = SqliteConnectOptions::from_str(url)?.create_if_missing(true);
    SqlitePoolOptions::new()
        .max_connections(5)
        .connect_with(options)
        .await
        .map_err(Into::into)
}

pub async fn migrate(pool: &SqlitePool) -> anyhow::Result<()> {
    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY NOT NULL,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL,
            extension_id TEXT,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY NOT NULL,
            user_id TEXT NOT NULL,
            expires_at TEXT NOT NULL,
            revoked INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS extensions (
            id TEXT PRIMARY KEY NOT NULL,
            display_name TEXT NOT NULL,
            sip_secret TEXT NOT NULL,
            status TEXT NOT NULL,
            owner_user_id TEXT,
            forward_mode TEXT NOT NULL DEFAULT 'off',
            forward_destination TEXT,
            dnd INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS contacts (
            id TEXT PRIMARY KEY NOT NULL,
            name TEXT NOT NULL,
            extension_id TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS call_records (
            id TEXT PRIMARY KEY NOT NULL,
            unique_id TEXT NOT NULL UNIQUE,
            caller TEXT NOT NULL,
            callee TEXT NOT NULL,
            started_at TEXT NOT NULL,
            answered_at TEXT,
            ended_at TEXT,
            disposition TEXT NOT NULL,
            duration_secs INTEGER NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS audit_events (
            id TEXT PRIMARY KEY NOT NULL,
            user_id TEXT,
            action TEXT NOT NULL,
            detail TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS recording_policy (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            enabled INTEGER NOT NULL DEFAULT 0,
            retention_days INTEGER NOT NULL DEFAULT 30,
            storage_path TEXT NOT NULL DEFAULT '/var/lib/family-sip/recordings'
        );
        INSERT OR IGNORE INTO recording_policy (id, enabled, retention_days, storage_path)
        VALUES (1, 0, 30, '/var/lib/family-sip/recordings');
        "#,
    )
    .execute(pool)
    .await?;

    let _ = sqlx::query(
        "ALTER TABLE extensions ADD COLUMN household_role TEXT NOT NULL DEFAULT 'parent'",
    )
    .execute(pool)
    .await;

    sqlx::query(
        r#"
        CREATE TABLE IF NOT EXISTS house_settings (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            mode TEXT NOT NULL DEFAULT 'normal',
            away_destination TEXT
        );
        INSERT OR IGNORE INTO house_settings (id, mode) VALUES (1, 'normal');
        "#,
    )
    .execute(pool)
    .await?;
    Ok(())
}
