use crate::error::ApiError;
use crate::models::ExtensionStatus;
use chrono::Utc;
use rand::Rng;
use sqlx::{sqlite::SqlitePool, Row};
use std::path::Path;
use uuid::Uuid;

pub fn generate_sip_secret() -> String {
    const CHARSET: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    let mut rng = rand::thread_rng();
    (0..24)
        .map(|_| {
            let idx = rng.gen_range(0..CHARSET.len());
            CHARSET[idx] as char
        })
        .collect()
}

pub async fn ensure_realtime_schema(realtime_path: &Path) -> anyhow::Result<()> {
    let url = format!("sqlite:{}?mode=rwc", realtime_path.display());
    let pool = sqlx::sqlite::SqlitePool::connect(&url).await?;
    let schema = include_str!("../../../deploy/asterisk/scripts/schema-realtime.sql");
    for stmt in schema.split(';') {
        let s = stmt.trim();
        if !s.is_empty() {
            sqlx::query(s).execute(&pool).await?;
        }
    }
    pool.close().await;
    Ok(())
}

async fn realtime_pool(path: &str) -> Result<SqlitePool, ApiError> {
    let url = format!("sqlite:{}?mode=rwc", path);
    sqlx::sqlite::SqlitePool::connect(&url)
        .await
        .map_err(|e| ApiError::Internal(e.into()))
}

pub async fn write_endpoint(
    realtime_path: &str,
    ext_id: &str,
    sip_secret: &str,
    disabled: bool,
) -> Result<(), ApiError> {
    let pool = realtime_pool(realtime_path).await?;
    sqlx::query("DELETE FROM ps_endpoints WHERE id = ?")
        .bind(ext_id)
        .execute(&pool)
        .await?;
    sqlx::query("DELETE FROM ps_auths WHERE id = ?")
        .bind(ext_id)
        .execute(&pool)
        .await?;
    sqlx::query("DELETE FROM ps_aors WHERE id = ?")
        .bind(ext_id)
        .execute(&pool)
        .await?;

    if disabled {
        pool.close().await;
        return Ok(());
    }

    sqlx::query(
        "INSERT INTO ps_aors (id, max_contacts, remove_existing) VALUES (?, 3, 'yes')",
    )
    .bind(ext_id)
    .execute(&pool)
    .await?;

    sqlx::query(
        "INSERT INTO ps_auths (id, auth_type, password, username) VALUES (?, 'digest', ?, ?)",
    )
    .bind(ext_id)
    .bind(sip_secret)
    .bind(ext_id)
    .execute(&pool)
    .await?;

    sqlx::query(
        r#"
        INSERT INTO ps_endpoints (id, transport, aors, auth, context, disallow, allow, direct_media)
        VALUES (?, 'transport-udp', ?, ?, 'internal', 'all', 'opus,ulaw,alaw', 'no')
        "#,
    )
    .bind(ext_id)
    .bind(ext_id)
    .bind(ext_id)
    .execute(&pool)
    .await?;

    pool.close().await;
    Ok(())
}

pub async fn verify_endpoint_visible(realtime_path: &str, ext_id: &str) -> Result<bool, ApiError> {
    let pool = realtime_pool(realtime_path).await?;
    let row = sqlx::query("SELECT id FROM ps_endpoints WHERE id = ?")
        .bind(ext_id)
        .fetch_optional(&pool)
        .await?;
    pool.close().await;
    Ok(row.is_some())
}

pub async fn create_extension_workflow(
    app_pool: &SqlitePool,
    realtime_path: &str,
    ext_id: &str,
    display_name: &str,
    owner_user_id: Option<Uuid>,
) -> Result<String, ApiError> {
    if !ext_id.chars().all(|c| c.is_ascii_digit()) || ext_id.len() != 4 {
        return Err(ApiError::BadRequest(
            "extension id must be 4 digits".into(),
        ));
    }

    let existing = sqlx::query("SELECT id FROM extensions WHERE id = ?")
        .bind(ext_id)
        .fetch_optional(app_pool)
        .await?;
    if existing.is_some() {
        return Err(ApiError::Conflict("extension already exists".into()));
    }

    let sip_secret = generate_sip_secret();
    let now = Utc::now().to_rfc3339();
    sqlx::query(
        r#"
        INSERT INTO extensions (id, display_name, sip_secret, status, owner_user_id, created_at, updated_at)
        VALUES (?, ?, ?, 'pending', ?, ?, ?)
        "#,
    )
    .bind(ext_id)
    .bind(display_name)
    .bind(&sip_secret)
    .bind(owner_user_id.map(|u| u.to_string()))
    .bind(&now)
    .bind(&now)
    .execute(app_pool)
    .await?;

    write_endpoint(realtime_path, ext_id, &sip_secret, false).await?;

    let visible = verify_endpoint_visible(realtime_path, ext_id).await?;
    if !visible {
        sqlx::query("UPDATE extensions SET status = 'failed', updated_at = ? WHERE id = ?")
            .bind(Utc::now().to_rfc3339())
            .bind(ext_id)
            .execute(app_pool)
            .await?;
        return Err(ApiError::Internal(anyhow::anyhow!(
            "asterisk realtime verify failed"
        )));
    }

    sqlx::query("UPDATE extensions SET status = 'active', updated_at = ? WHERE id = ?")
        .bind(Utc::now().to_rfc3339())
        .bind(ext_id)
        .execute(app_pool)
        .await?;

    Ok(sip_secret)
}

pub async fn set_extension_disabled(
    app_pool: &SqlitePool,
    realtime_path: &str,
    ext_id: &str,
    disabled: bool,
) -> Result<(), ApiError> {
    let row = sqlx::query("SELECT sip_secret FROM extensions WHERE id = ?")
        .bind(ext_id)
        .fetch_optional(app_pool)
        .await?
        .ok_or(ApiError::NotFound)?;

    let secret: String = row.try_get("sip_secret").unwrap_or_default();
    write_endpoint(realtime_path, ext_id, &secret, disabled).await?;

    let status = if disabled {
        ExtensionStatus::Disabled
    } else {
        ExtensionStatus::Active
    };
    sqlx::query("UPDATE extensions SET status = ?, updated_at = ? WHERE id = ?")
        .bind(status_to_str(&status))
        .bind(Utc::now().to_rfc3339())
        .bind(ext_id)
        .execute(app_pool)
        .await?;
    Ok(())
}

fn status_to_str(s: &ExtensionStatus) -> &'static str {
    match s {
        ExtensionStatus::Pending => "pending",
        ExtensionStatus::Active => "active",
        ExtensionStatus::Failed => "failed",
        ExtensionStatus::Disabled => "disabled",
    }
}

pub fn validate_transfer_destination(dest: &str) -> Result<(), ApiError> {
    if dest.len() == 4 && dest.chars().all(|c| c.is_ascii_digit()) {
        return Ok(());
    }
    if dest == "8000" || dest == "9000" || dest == "*97" {
        return Ok(());
    }
    Err(ApiError::BadRequest(
        "destination not permitted by policy".into(),
    ))
}
