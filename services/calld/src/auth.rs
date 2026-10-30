use crate::config::Config;
use crate::error::ApiError;
use crate::models::{LoginRequest, User, UserRole};
use argon2::{
    password_hash::{PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use chrono::{Duration, Utc};
use rand::rngs::OsRng;
use sqlx::SqlitePool;
use uuid::Uuid;

pub fn hash_password(password: &str) -> anyhow::Result<String> {
    let salt = SaltString::generate(&mut OsRng);
    let hash = Argon2::default()
        .hash_password(password.as_bytes(), &salt)
        .map_err(|e| anyhow::anyhow!("hash password: {e}"))?
        .to_string();
    Ok(hash)
}

pub fn verify_password_pub(password: &str, hash: &str) -> bool {
    verify_password(password, hash)
}

fn verify_password(password: &str, hash: &str) -> bool {
    PasswordHash::new(hash)
        .and_then(|h| Argon2::default().verify_password(password.as_bytes(), &h))
        .is_ok()
}

pub async fn bootstrap_admin(pool: &SqlitePool, config: &Config) -> anyhow::Result<()> {
    let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM users")
        .fetch_one(pool)
        .await?;
    if count.0 > 0 {
        return Ok(());
    }
    let id = Uuid::new_v4();
    let hash = hash_password(&config.bootstrap_admin_password)?;
    let now = Utc::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO users (id, username, password_hash, role, extension_id, created_at) VALUES (?, ?, ?, ?, NULL, ?)",
    )
    .bind(id.to_string())
    .bind(&config.bootstrap_admin_user)
    .bind(&hash)
    .bind("admin")
    .bind(&now)
    .execute(pool)
    .await?;
    tracing::warn!(
        "created bootstrap admin user '{}' — change password immediately",
        config.bootstrap_admin_user
    );
    seed_default_contacts(pool).await?;
    Ok(())
}

async fn seed_default_contacts(pool: &SqlitePool) -> anyhow::Result<()> {
    let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM contacts")
        .fetch_one(pool)
        .await?;
    if count.0 > 0 {
        return Ok(());
    }
    let now = Utc::now().to_rfc3339();
    for (name, ext) in [("Ring group", "8000"), ("Conference", "9000")] {
        sqlx::query(
            "INSERT INTO contacts (id, name, extension_id, created_at) VALUES (?, ?, ?, ?)",
        )
        .bind(Uuid::new_v4().to_string())
        .bind(name)
        .bind(ext)
        .bind(&now)
        .execute(pool)
        .await?;
    }
    Ok(())
}

pub async fn login(
    pool: &SqlitePool,
    req: LoginRequest,
) -> Result<(String, User), ApiError> {
    let row = sqlx::query_as::<_, (String, String, String, Option<String>, String, String)>(
        "SELECT id, username, password_hash, extension_id, role, created_at FROM users WHERE username = ?",
    )
    .bind(&req.username)
    .fetch_optional(pool)
    .await?
    .ok_or(ApiError::Unauthorized)?;

    if !verify_password(&req.password, &row.2) {
        audit(pool, None, "login_failed", &req.username).await?;
        return Err(ApiError::Unauthorized);
    }

    let token = Uuid::new_v4().to_string();
    let expires = (Utc::now() + Duration::days(7)).to_rfc3339();
    sqlx::query("INSERT INTO sessions (token, user_id, expires_at, revoked) VALUES (?, ?, ?, 0)")
        .bind(&token)
        .bind(&row.0)
        .bind(&expires)
        .execute(pool)
        .await?;

    audit(pool, Some(Uuid::parse_str(&row.0).unwrap()), "login", "").await?;

    let user = User {
        id: Uuid::parse_str(&row.0).unwrap(),
        username: row.1,
        role: if row.4 == "admin" {
            UserRole::Admin
        } else {
            UserRole::Member
        },
        extension_id: row.3,
        created_at: chrono::DateTime::parse_from_rfc3339(&row.5)
            .map(|d| d.with_timezone(&Utc))
            .unwrap_or_else(|_| Utc::now()),
    };
    Ok((token, user))
}

pub async fn logout(pool: &SqlitePool, token: &str) -> Result<(), ApiError> {
    sqlx::query("UPDATE sessions SET revoked = 1 WHERE token = ?")
        .bind(token)
        .execute(pool)
        .await?;
    Ok(())
}

pub async fn resolve_user(pool: &SqlitePool, token: &str) -> Result<User, ApiError> {
    let row = sqlx::query_as::<_, (String, String, String, Option<String>, String, String, i64)>(
        r#"
        SELECT u.id, u.username, u.role, u.extension_id, u.created_at, s.expires_at, s.revoked
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ?
        "#,
    )
    .bind(token)
    .fetch_optional(pool)
    .await?
    .ok_or(ApiError::Unauthorized)?;

    if row.6 != 0 {
        return Err(ApiError::Unauthorized);
    }
    let expires = chrono::DateTime::parse_from_rfc3339(&row.5)
        .map_err(|_| ApiError::Unauthorized)?;
    if expires < Utc::now() {
        return Err(ApiError::Unauthorized);
    }

    Ok(User {
        id: Uuid::parse_str(&row.0).unwrap(),
        username: row.1,
        role: if row.2 == "admin" {
            UserRole::Admin
        } else {
            UserRole::Member
        },
        extension_id: row.3,
        created_at: chrono::DateTime::parse_from_rfc3339(&row.4)
            .map(|d| d.with_timezone(&Utc))
            .unwrap_or_else(|_| Utc::now()),
    })
}

pub async fn audit(
    pool: &SqlitePool,
    user_id: Option<Uuid>,
    action: &str,
    detail: &str,
) -> Result<(), ApiError> {
    let id = Uuid::new_v4();
    let now = Utc::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO audit_events (id, user_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(id.to_string())
    .bind(user_id.map(|u| u.to_string()))
    .bind(action)
    .bind(detail)
    .bind(&now)
    .execute(pool)
    .await?;
    Ok(())
}

pub fn require_admin(user: &User) -> Result<(), ApiError> {
    if user.role != UserRole::Admin {
        return Err(ApiError::Forbidden);
    }
    Ok(())
}

pub async fn create_member(
    pool: &SqlitePool,
    admin: &User,
    username: &str,
    password: &str,
    extension_id: Option<&str>,
) -> Result<User, ApiError> {
    require_admin(admin)?;
    if username.is_empty() || password.len() < 8 {
        return Err(ApiError::BadRequest(
            "username required and password min 8 chars".into(),
        ));
    }
    if let Some(ext) = extension_id {
        let exists = sqlx::query("SELECT id FROM extensions WHERE id = ? AND status = 'active'")
            .bind(ext)
            .fetch_optional(pool)
            .await?;
        if exists.is_none() {
            return Err(ApiError::BadRequest("extension not active".into()));
        }
    }
    let id = Uuid::new_v4();
    let hash = hash_password(password).map_err(ApiError::Internal)?;
    let now = Utc::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO users (id, username, password_hash, role, extension_id, created_at) VALUES (?, ?, ?, 'member', ?, ?)",
    )
    .bind(id.to_string())
    .bind(username)
    .bind(&hash)
    .bind(extension_id)
    .bind(&now)
    .execute(pool)
    .await
    .map_err(|e| {
        if e.to_string().contains("UNIQUE") {
            ApiError::Conflict("username taken".into())
        } else {
            ApiError::Internal(e.into())
        }
    })?;

    Ok(User {
        id,
        username: username.to_string(),
        role: UserRole::Member,
        extension_id: extension_id.map(|s| s.to_string()),
        created_at: Utc::now(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use sqlx::sqlite::SqlitePoolOptions;

    async fn test_pool() -> SqlitePool {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .expect("in-memory sqlite");
        crate::db::migrate(&pool).await.expect("migrate");
        pool
    }

    fn test_config() -> Config {
        Config {
            database_url: "sqlite::memory:".into(),
            realtime_db_path: "./realtime.sqlite3".into(),
            ari_url: "http://127.0.0.1:8088/ari".into(),
            ari_user: "calld".into(),
            ari_password: "strong-test-ari-password".into(),
            bind_addr: "127.0.0.1:0".into(),
            bootstrap_admin_user: "admin".into(),
            bootstrap_admin_password: "strong-admin-password".into(),
            sip_public_host: None,
            sip_port: 5060,
            sip_transport: "udp".into(),
            cdr_db_path: None,
            cors_allowed_origins: vec![],
            allow_default_secrets: false,
            ami: crate::ami::AmiConfig {
                host: "127.0.0.1".into(),
                port: 5038,
                user: "calld".into(),
                secret: "strong-ami-secret".into(),
            },
        }
    }

    #[tokio::test]
    async fn bootstrap_login_and_logout_lifecycle() {
        let pool = test_pool().await;
        let cfg = test_config();
        bootstrap_admin(&pool, &cfg).await.unwrap();
        // Idempotent when users already exist
        bootstrap_admin(&pool, &cfg).await.unwrap();

        let (token, user) = login(
            &pool,
            LoginRequest {
                username: "admin".into(),
                password: "strong-admin-password".into(),
            },
        )
        .await
        .unwrap();
        assert_eq!(user.role, UserRole::Admin);
        assert_eq!(resolve_user(&pool, &token).await.unwrap().username, "admin");

        logout(&pool, &token).await.unwrap();
        assert!(resolve_user(&pool, &token).await.is_err());
    }

    #[tokio::test]
    async fn create_member_enforces_admin_and_password_length() {
        let pool = test_pool().await;
        let cfg = test_config();
        bootstrap_admin(&pool, &cfg).await.unwrap();
        let (_, admin) = login(
            &pool,
            LoginRequest {
                username: "admin".into(),
                password: "strong-admin-password".into(),
            },
        )
        .await
        .unwrap();

        assert!(create_member(&pool, &admin, "alice", "short", None)
            .await
            .is_err());

        let member = create_member(&pool, &admin, "alice", "longpass123", None)
            .await
            .unwrap();
        assert_eq!(member.role, UserRole::Member);
        assert!(require_admin(&member).is_err());
        assert!(create_member(&pool, &member, "bob", "longpass123", None)
            .await
            .is_err());
    }
}
