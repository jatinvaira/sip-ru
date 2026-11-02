use crate::auth::{audit, login, logout, require_admin, resolve_user};
use crate::error::ApiError;
use crate::models::{
    CallRecord, Contact, CreateExtensionRequest, CreateMemberRequest, Extension, ExtensionStatus,
    ForwardRequest, HouseModeUpdate, HouseState, HouseholdRoleUpdate, LoginRequest, LoginResponse,
    PresenceEntry, RecordingPolicyResponse, RecordingPolicyUpdate, SipConfigResponse,
    TransferRequest, User, UserRole,
};
use crate::provision::{
    create_extension_workflow, set_extension_disabled, validate_transfer_destination,
};
use crate::state::AppState;
use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Path, Query, State,
    },
    http::{header, HeaderMap, HeaderValue, Method, StatusCode},
    response::IntoResponse,
    routing::{delete, get, post},
    Json, Router,
};
use chrono::Utc;
use serde::Deserialize;
use serde_json::json;
use std::sync::Arc;
use tower_http::cors::{AllowOrigin, CorsLayer};
use tower_http::trace::TraceLayer;
use uuid::Uuid;

fn build_cors_layer(allowed_origins: &[String]) -> CorsLayer {
    if allowed_origins.iter().any(|o| o == "*") {
        return CorsLayer::permissive();
    }
    let origins: Vec<HeaderValue> = allowed_origins
        .iter()
        .filter_map(|o| HeaderValue::from_str(o).ok())
        .collect();
    if origins.is_empty() {
        return CorsLayer::new();
    }
    CorsLayer::new()
        .allow_origin(AllowOrigin::list(origins))
        .allow_methods([Method::GET, Method::POST, Method::DELETE, Method::OPTIONS])
        .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE])
}

pub fn router(state: Arc<AppState>) -> Router {
    let cors = build_cors_layer(&state.config.cors_allowed_origins);
    Router::new()
        .route("/health", get(health))
        .route("/api/v1/auth/login", post(auth_login))
        .route("/api/v1/auth/logout", post(auth_logout))
        .route("/api/v1/me", get(me))
        .route(
            "/api/v1/extensions",
            get(list_extensions).post(create_extension),
        )
        .route("/api/v1/extensions/{id}/disable", post(disable_extension))
        .route("/api/v1/extensions/{id}/enable", post(enable_extension))
        .route(
            "/api/v1/extensions/{id}/credentials",
            get(extension_credentials),
        )
        .route("/api/v1/contacts", get(list_contacts).post(create_contact))
        .route("/api/v1/contacts/{id}", delete(delete_contact))
        .route("/api/v1/users/{id}", delete(delete_user))
        .route("/api/v1/me/password", post(change_password))
        .route("/api/v1/me/state", get(me_state))
        .route("/api/v1/extensions/{id}", delete(delete_extension))
        .route("/api/v1/audit", get(list_audit))
        .route("/api/v1/calls/history", get(call_history))
        .route("/api/v1/presence", get(presence))
        .route("/api/v1/calls/transfer", post(transfer_call))
        .route("/api/v1/me/forward", post(set_forward))
        .route("/api/v1/me/dnd", post(set_dnd))
        .route("/api/v1/config/sip", get(sip_config))
        .route("/api/v1/users", get(list_users).post(create_member))
        .route(
            "/api/v1/recording/policy",
            get(get_recording_policy).post(set_recording_policy),
        )
        .route("/api/v1/house", get(get_house).post(set_house))
        .route("/api/v1/extensions/{id}/role", post(set_household_role))
        .route("/api/v1/ws", get(ws_handler))
        .layer(TraceLayer::new_for_http())
        .layer(cors)
        .with_state(state)
}

async fn health() -> impl IntoResponse {
    Json(json!({ "status": "ok" }))
}

fn bearer_token(headers: &HeaderMap) -> Result<String, ApiError> {
    let auth = headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .ok_or(ApiError::Unauthorized)?;
    let token = auth.strip_prefix("Bearer ").ok_or(ApiError::Unauthorized)?;
    Ok(token.to_string())
}

async fn auth_login(
    State(state): State<Arc<AppState>>,
    Json(body): Json<LoginRequest>,
) -> Result<Json<LoginResponse>, ApiError> {
    // Rate limit: >10 failed logins for this username in the last minute.
    let since = (Utc::now() - chrono::Duration::minutes(1)).to_rfc3339();
    let fails: (i64,) = sqlx::query_as(
        "SELECT COUNT(*) FROM audit_events WHERE action = 'login_failed' AND detail = ? AND created_at > ?",
    )
    .bind(&body.username)
    .bind(&since)
    .fetch_one(&state.pool)
    .await?;
    if fails.0 > 10 {
        return Err(ApiError::TooMany);
    }
    let (token, user) = login(&state.pool, body).await?;
    Ok(Json(LoginResponse { token, user }))
}

async fn auth_logout(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<StatusCode, ApiError> {
    let token = bearer_token(&headers)?;
    logout(&state.pool, &token).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn me(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<User>, ApiError> {
    let token = bearer_token(&headers)?;
    let user = resolve_user(&state.pool, &token).await?;
    Ok(Json(user))
}

async fn list_extensions(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Vec<Extension>>, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    let rows = if user.role == UserRole::Admin {
        sqlx::query_as::<_, (String, String, String, Option<String>, String, String, String)>(
            "SELECT id, display_name, status, owner_user_id, COALESCE(household_role, 'parent'), created_at, updated_at FROM extensions ORDER BY id",
        )
        .fetch_all(&state.pool)
        .await?
    } else if let Some(ext) = &user.extension_id {
        sqlx::query_as::<_, (String, String, String, Option<String>, String, String, String)>(
            "SELECT id, display_name, status, owner_user_id, COALESCE(household_role, 'parent'), created_at, updated_at FROM extensions WHERE id = ?",
        )
        .bind(ext)
        .fetch_all(&state.pool)
        .await?
    } else {
        vec![]
    };

    Ok(Json(
        rows.into_iter()
            .map(|r| Extension {
                id: r.0,
                display_name: r.1,
                status: parse_status(&r.2),
                owner_user_id: r.3.and_then(|s| Uuid::parse_str(&s).ok()),
                household_role: r.4,
                created_at: parse_dt(&r.5),
                updated_at: parse_dt(&r.6),
            })
            .collect(),
    ))
}

async fn create_extension(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<CreateExtensionRequest>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    require_admin(&user)?;
    let owner = if let Some(name) = &body.owner_username {
        let row = sqlx::query_as::<_, (String,)>("SELECT id FROM users WHERE username = ?")
            .bind(name)
            .fetch_optional(&state.pool)
            .await?
            .ok_or(ApiError::BadRequest("owner not found".into()))?;
        Some(Uuid::parse_str(&row.0).unwrap())
    } else {
        None
    };

    let secret = create_extension_workflow(
        &state.pool,
        &state.config.realtime_db_path,
        &body.id,
        &body.display_name,
        owner,
    )
    .await?;

    audit(&state.pool, Some(user.id), "extension_create", &body.id).await?;

    Ok(Json(json!({
        "id": body.id,
        "sip_secret": secret,
        "status": "active"
    })))
}

async fn disable_extension(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<StatusCode, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    require_admin(&user)?;
    set_extension_disabled(&state.pool, &state.config.realtime_db_path, &id, true).await?;
    audit(&state.pool, Some(user.id), "extension_disable", &id).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn enable_extension(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<StatusCode, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    require_admin(&user)?;
    set_extension_disabled(&state.pool, &state.config.realtime_db_path, &id, false).await?;
    audit(&state.pool, Some(user.id), "extension_enable", &id).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn extension_credentials(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    if user.role != UserRole::Admin && user.extension_id.as_deref() != Some(&id) {
        return Err(ApiError::Forbidden);
    }
    let row = sqlx::query_as::<_, (String,)>(
        "SELECT sip_secret FROM extensions WHERE id = ? AND status = 'active'",
    )
    .bind(&id)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::NotFound)?;
    Ok(Json(json!({
        "extension_id": id,
        "password": row.0,
        "domain": state.config.sip_public_host,
        "port": state.config.sip_port,
        "transport": state.config.sip_transport,
    })))
}

async fn sip_config(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<SipConfigResponse>, ApiError> {
    let _user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    Ok(Json(SipConfigResponse {
        domain: state.config.sip_public_host.clone(),
        port: state.config.sip_port,
        transport: state.config.sip_transport.clone(),
    }))
}

async fn create_member(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<CreateMemberRequest>,
) -> Result<Json<User>, ApiError> {
    let admin = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    let user = crate::auth::create_member(
        &state.pool,
        &admin,
        &body.username,
        &body.password,
        body.extension_id.as_deref(),
    )
    .await?;
    audit(&state.pool, Some(admin.id), "user_create", &body.username).await?;
    Ok(Json(user))
}

async fn get_recording_policy(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<RecordingPolicyResponse>, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    require_admin(&user)?;
    let row = sqlx::query_as::<_, (i64, i64, String)>(
        "SELECT enabled, retention_days, storage_path FROM recording_policy WHERE id = 1",
    )
    .fetch_one(&state.pool)
    .await?;
    Ok(Json(RecordingPolicyResponse {
        enabled: row.0 != 0,
        retention_days: row.1,
        storage_path: row.2,
    }))
}

async fn set_recording_policy(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<RecordingPolicyUpdate>,
) -> Result<StatusCode, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    require_admin(&user)?;
    let days = body.retention_days.unwrap_or(30).clamp(1, 365);
    crate::ami::db_put(
        &state.config.ami,
        "family",
        "recording",
        if body.enabled { "1" } else { "0" },
    )
    .await
    .map_err(|e| tracing::warn!("AMI recording sync: {e}"))
    .ok();
    sqlx::query("UPDATE recording_policy SET enabled = ?, retention_days = ? WHERE id = 1")
        .bind(if body.enabled { 1 } else { 0 })
        .bind(days)
        .execute(&state.pool)
        .await?;
    audit(
        &state.pool,
        Some(user.id),
        "recording_policy",
        if body.enabled { "enabled" } else { "disabled" },
    )
    .await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn list_contacts(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Vec<Contact>>, ApiError> {
    let _user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    let rows = sqlx::query_as::<_, (String, String, String, String)>(
        "SELECT id, name, extension_id, created_at FROM contacts ORDER BY name",
    )
    .fetch_all(&state.pool)
    .await?;
    Ok(Json(
        rows.into_iter()
            .map(|r| Contact {
                id: Uuid::parse_str(&r.0).unwrap(),
                name: r.1,
                extension_id: r.2,
                created_at: parse_dt(&r.3),
            })
            .collect(),
    ))
}

#[derive(Deserialize)]
struct CreateContactBody {
    name: String,
    extension_id: String,
}

async fn create_contact(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<CreateContactBody>,
) -> Result<StatusCode, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    let _ = &user;
    validate_transfer_destination(&body.extension_id)?;
    let id = Uuid::new_v4();
    sqlx::query("INSERT INTO contacts (id, name, extension_id, created_at) VALUES (?, ?, ?, ?)")
        .bind(id.to_string())
        .bind(&body.name)
        .bind(&body.extension_id)
        .bind(Utc::now().to_rfc3339())
        .execute(&state.pool)
        .await?;
    Ok(StatusCode::CREATED)
}

#[derive(Deserialize)]
struct HistoryQuery {
    limit: Option<i64>,
}

async fn call_history(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Query(q): Query<HistoryQuery>,
) -> Result<Json<Vec<CallRecord>>, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    let limit = q.limit.unwrap_or(50).min(200);
    let rows = if user.role == UserRole::Admin {
        sqlx::query_as::<_, (String, String, String, String, String, Option<String>, Option<String>, String, i64)>(
            "SELECT id, unique_id, caller, callee, started_at, answered_at, ended_at, disposition, duration_secs FROM call_records ORDER BY started_at DESC LIMIT ?",
        )
        .bind(limit)
        .fetch_all(&state.pool)
        .await?
    } else if let Some(ext) = &user.extension_id {
        sqlx::query_as::<_, (String, String, String, String, String, Option<String>, Option<String>, String, i64)>(
            r#"
            SELECT id, unique_id, caller, callee, started_at, answered_at, ended_at, disposition, duration_secs
            FROM call_records
            WHERE caller = ? OR callee = ?
            ORDER BY started_at DESC LIMIT ?
            "#,
        )
        .bind(ext)
        .bind(ext)
        .bind(limit)
        .fetch_all(&state.pool)
        .await?
    } else {
        vec![]
    };

    Ok(Json(
        rows.into_iter()
            .map(|r| CallRecord {
                id: Uuid::parse_str(&r.0).unwrap(),
                unique_id: r.1,
                caller: r.2,
                callee: r.3,
                started_at: parse_dt(&r.4),
                answered_at: r.5.as_deref().map(parse_dt),
                ended_at: r.6.as_deref().map(parse_dt),
                disposition: r.7,
                duration_secs: r.8,
            })
            .collect(),
    ))
}

async fn presence(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Vec<PresenceEntry>>, ApiError> {
    let _user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    let realtime = &state.config.realtime_db_path;
    let url = format!("sqlite:{}?mode=ro", realtime);
    let pool = sqlx::sqlite::SqlitePool::connect(&url)
        .await
        .map_err(|e| ApiError::Internal(e.into()))?;
    let exts = sqlx::query_as::<_, (String,)>("SELECT id FROM extensions WHERE status = 'active'")
        .fetch_all(&state.pool)
        .await?;
    let mut out = Vec::new();
    for (id,) in exts {
        // Registration lives in ps_contacts (created by REGISTER), not
        // ps_endpoints (provisioned) — checking endpoints reported every
        // provisioned extension as registered forever.
        let registered = sqlx::query("SELECT 1 FROM ps_contacts WHERE endpoint = ? LIMIT 1")
            .bind(&id)
            .fetch_optional(&pool)
            .await
            .map(|r| r.is_some())
            .unwrap_or(false);
        out.push(PresenceEntry {
            extension_id: id,
            registered,
            contact: None,
        });
    }
    pool.close().await;
    Ok(Json(out))
}

async fn transfer_call(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<TransferRequest>,
) -> Result<Json<serde_json::Value>, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    validate_transfer_destination(&body.destination)?;
    audit(
        &state.pool,
        Some(user.id),
        "transfer_request",
        &body.destination,
    )
    .await?;
    Ok(Json(json!({
        "status": "accepted",
        "note": "execute transfer in client via SIP REFER; destination policy-checked"
    })))
}

async fn set_forward(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<ForwardRequest>,
) -> Result<StatusCode, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    let ext = user
        .extension_id
        .ok_or(ApiError::BadRequest("no extension bound".into()))?;
    if body.mode != "off" {
        let dest = body
            .destination
            .as_deref()
            .ok_or(ApiError::BadRequest("destination required".into()))?;
        validate_transfer_destination(dest)?;
    }
    sqlx::query(
        "UPDATE extensions SET forward_mode = ?, forward_destination = ?, updated_at = ? WHERE id = ?",
    )
    .bind(&body.mode)
    .bind(&body.destination)
    .bind(Utc::now().to_rfc3339())
    .bind(&ext)
    .execute(&state.pool)
    .await?;
    sync_ext_policy(&state, &ext).await;
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
struct DndBody {
    enabled: bool,
}

async fn set_dnd(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<DndBody>,
) -> Result<StatusCode, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    let ext = user
        .extension_id
        .ok_or(ApiError::BadRequest("no extension bound".into()))?;
    sqlx::query("UPDATE extensions SET dnd = ?, updated_at = ? WHERE id = ?")
        .bind(if body.enabled { 1 } else { 0 })
        .bind(Utc::now().to_rfc3339())
        .bind(&ext)
        .execute(&state.pool)
        .await?;
    sync_ext_policy(&state, &ext).await;
    Ok(StatusCode::NO_CONTENT)
}

async fn ws_handler(
    ws: WebSocketUpgrade,
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<impl IntoResponse, ApiError> {
    let token = bearer_token(&headers)?;
    let user = resolve_user(&state.pool, &token).await?;
    Ok(ws.on_upgrade(move |socket| handle_ws(socket, state, user)))
}

async fn handle_ws(mut socket: WebSocket, state: Arc<AppState>, user: User) {
    let mut rx = state.events.subscribe();
    let welcome = json!({ "type": "welcome", "user": user.username });
    if socket
        .send(Message::Text(welcome.to_string().into()))
        .await
        .is_err()
    {
        return;
    }
    loop {
        tokio::select! {
            msg = socket.recv() => {
                match msg {
                    Some(Ok(Message::Close(_))) | None => break,
                    Some(Ok(Message::Ping(p))) => { let _ = socket.send(Message::Pong(p)).await; }
                    _ => {}
                }
            }
            ev = rx.recv() => {
                if let Ok(payload) = ev {
                    // ARI call events are admin-only; house mode changes
                    // go to everyone. Don't leak other members' call
                    // activity to every connected phone.
                    let is_house = payload.contains("\"house_mode\"");
                    if user.role != UserRole::Admin && !is_house {
                        continue;
                    }
                    if socket.send(Message::Text(payload.into())).await.is_err() {
                        break;
                    }
                }
            }
        }
    }
}

pub async fn sync_ext_policy(state: &AppState, ext: &str) {
    let row = sqlx::query_as::<_, (i64, String, Option<String>, String)>(
        "SELECT dnd, forward_mode, forward_destination, COALESCE(household_role,'parent') FROM extensions WHERE id = ?",
    )
    .bind(ext)
    .fetch_optional(&state.pool)
    .await;
    if let Ok(Some((dnd, mode, dest, role))) = row {
        crate::ami::sync_extension(
            &state.config.ami,
            ext,
            dnd != 0,
            &mode,
            dest.as_deref(),
            &role,
        )
        .await;
    }
}

pub async fn resync_policy(state: &AppState) {
    if let Ok(rows) = sqlx::query_as::<_, (String,)>("SELECT id FROM extensions")
        .fetch_all(&state.pool)
        .await
    {
        for (ext,) in rows {
            sync_ext_policy(state, &ext).await;
        }
    }
    if let Ok(Some((mode,))) =
        sqlx::query_as::<_, (String,)>("SELECT mode FROM house_settings WHERE id = 1")
            .fetch_optional(&state.pool)
            .await
    {
        crate::ami::sync_mode(&state.config.ami, &mode).await;
    }
    if let Ok(Some((enabled,))) =
        sqlx::query_as::<_, (i64,)>("SELECT enabled FROM recording_policy WHERE id = 1")
            .fetch_optional(&state.pool)
            .await
    {
        let _ = crate::ami::db_put(
            &state.config.ami,
            "family",
            "recording",
            if enabled != 0 { "1" } else { "0" },
        )
        .await;
    }
}

async fn delete_contact(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<StatusCode, ApiError> {
    let _user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    Uuid::parse_str(&id).map_err(|_| ApiError::BadRequest("bad contact id".into()))?;
    sqlx::query("DELETE FROM contacts WHERE id = ?")
        .bind(&id)
        .execute(&state.pool)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn list_users(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Vec<User>>, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    require_admin(&user)?;
    let rows = sqlx::query_as::<_, (String, String, String, Option<String>, String)>(
        "SELECT id, username, role, extension_id, created_at FROM users ORDER BY username",
    )
    .fetch_all(&state.pool)
    .await?;
    Ok(Json(
        rows.into_iter()
            .map(|r| User {
                id: Uuid::parse_str(&r.0).unwrap_or_default(),
                username: r.1,
                role: if r.2 == "admin" {
                    UserRole::Admin
                } else {
                    UserRole::Member
                },
                extension_id: r.3,
                created_at: parse_dt(&r.4),
            })
            .collect(),
    ))
}

async fn delete_user(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<StatusCode, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    require_admin(&user)?;
    if user.id.to_string() == id {
        return Err(ApiError::BadRequest("cannot delete yourself".into()));
    }
    sqlx::query("DELETE FROM sessions WHERE user_id = ?")
        .bind(&id)
        .execute(&state.pool)
        .await?;
    let changed = sqlx::query("DELETE FROM users WHERE id = ?")
        .bind(&id)
        .execute(&state.pool)
        .await?;
    if changed.rows_affected() == 0 {
        return Err(ApiError::NotFound);
    }
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
struct ChangePasswordBody {
    current_password: String,
    new_password: String,
}

async fn change_password(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<ChangePasswordBody>,
) -> Result<StatusCode, ApiError> {
    let token = bearer_token(&headers)?;
    let user = resolve_user(&state.pool, &token).await?;
    if body.new_password.len() < 8 {
        return Err(ApiError::BadRequest("password min 8 chars".into()));
    }
    let row = sqlx::query_as::<_, (String,)>("SELECT password_hash FROM users WHERE id = ?")
        .bind(user.id.to_string())
        .fetch_one(&state.pool)
        .await?;
    // Reuse login verification by attempting a hash check via a fresh login path:
    let ok = crate::auth::verify_password_pub(&body.current_password, &row.0);
    if !ok {
        return Err(ApiError::Unauthorized);
    }
    let hash = crate::auth::hash_password(&body.new_password).map_err(ApiError::Internal)?;
    sqlx::query("UPDATE users SET password_hash = ? WHERE id = ?")
        .bind(&hash)
        .bind(user.id.to_string())
        .execute(&state.pool)
        .await?;
    // Revoke other sessions, keep the caller's.
    sqlx::query("UPDATE sessions SET revoked = 1 WHERE user_id = ? AND token != ?")
        .bind(user.id.to_string())
        .bind(&token)
        .execute(&state.pool)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn me_state(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<serde_json::Value>, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    let ext = user
        .extension_id
        .ok_or(ApiError::BadRequest("no extension bound".into()))?;
    let row = sqlx::query_as::<_, (i64, String, Option<String>, String)>(
        "SELECT dnd, forward_mode, forward_destination, COALESCE(household_role,'parent') FROM extensions WHERE id = ?",
    )
    .bind(&ext)
    .fetch_optional(&state.pool)
    .await?
    .ok_or(ApiError::NotFound)?;
    Ok(Json(json!({
        "extension_id": ext,
        "dnd": row.0 != 0,
        "forward_mode": row.1,
        "forward_destination": row.2,
        "household_role": row.3,
    })))
}

async fn delete_extension(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<StatusCode, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    require_admin(&user)?;
    crate::provision::set_extension_disabled(
        &state.pool,
        &state.config.realtime_db_path,
        &id,
        true,
    )
    .await?;
    sqlx::query("UPDATE users SET extension_id = NULL WHERE extension_id = ?")
        .bind(&id)
        .execute(&state.pool)
        .await?;
    sqlx::query("DELETE FROM extensions WHERE id = ?")
        .bind(&id)
        .execute(&state.pool)
        .await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn list_audit(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Vec<serde_json::Value>>, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    require_admin(&user)?;
    let rows = sqlx::query_as::<_, (String, Option<String>, String, String, String)>(
        "SELECT id, user_id, action, detail, created_at FROM audit_events ORDER BY created_at DESC LIMIT 100",
    )
    .fetch_all(&state.pool)
    .await?;
    Ok(Json(
        rows.into_iter()
            .map(|r| json!({"id": r.0, "user_id": r.1, "action": r.2, "detail": r.3, "created_at": r.4}))
            .collect(),
    ))
}

fn valid_mode(mode: &str) -> bool {
    matches!(
        mode,
        "normal" | "dinner" | "school" | "bedtime" | "away" | "emergency"
    )
}

fn valid_role(role: &str) -> bool {
    matches!(role, "parent" | "child" | "guest")
}

async fn get_house(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<HouseState>, ApiError> {
    let _user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    let row = sqlx::query_as::<_, (String, Option<String>)>(
        "SELECT mode, away_destination FROM house_settings WHERE id = 1",
    )
    .fetch_optional(&state.pool)
    .await?;
    let (mode, away) = row.unwrap_or(("normal".into(), None));
    Ok(Json(HouseState {
        mode,
        away_destination: away,
    }))
}

async fn set_house(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Json(body): Json<HouseModeUpdate>,
) -> Result<StatusCode, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    require_admin(&user)?;
    if !valid_mode(&body.mode) {
        return Err(ApiError::BadRequest("unknown house mode".into()));
    }
    if body.mode == "away" {
        let dest = body
            .away_destination
            .as_deref()
            .filter(|s| !s.is_empty())
            .ok_or(ApiError::BadRequest("away destination required".into()))?;
        validate_transfer_destination(dest)?;
    }
    sqlx::query("UPDATE house_settings SET mode = ?, away_destination = ? WHERE id = 1")
        .bind(&body.mode)
        .bind(&body.away_destination)
        .execute(&state.pool)
        .await?;

    match body.mode.as_str() {
        "normal" | "emergency" => {
            sqlx::query(
                "UPDATE extensions SET dnd = 0, forward_mode = 'off', forward_destination = NULL, updated_at = ?",
            )
            .bind(Utc::now().to_rfc3339())
            .execute(&state.pool)
            .await?;
        }
        "dinner" => {
            sqlx::query("UPDATE extensions SET dnd = 1, updated_at = ?")
                .bind(Utc::now().to_rfc3339())
                .execute(&state.pool)
                .await?;
        }
        "school" => {
            sqlx::query(
                "UPDATE extensions SET dnd = CASE WHEN household_role = 'child' THEN 1 ELSE 0 END, updated_at = ?",
            )
            .bind(Utc::now().to_rfc3339())
            .execute(&state.pool)
            .await?;
        }
        "bedtime" => {
            sqlx::query(
                "UPDATE extensions SET dnd = CASE WHEN household_role = 'parent' THEN 0 ELSE 1 END, updated_at = ?",
            )
            .bind(Utc::now().to_rfc3339())
            .execute(&state.pool)
            .await?;
        }
        "away" => {
            sqlx::query(
                "UPDATE extensions SET dnd = 0, forward_mode = 'always', forward_destination = ?, updated_at = ?",
            )
            .bind(&body.away_destination)
            .bind(Utc::now().to_rfc3339())
            .execute(&state.pool)
            .await?;
        }
        _ => {}
    }

    crate::ami::sync_mode(&state.config.ami, &body.mode).await;
    resync_policy(&state).await;
    let _ = state
        .events
        .send(json!({ "type": "house_mode", "mode": body.mode }).to_string());
    audit(&state.pool, Some(user.id), "house_mode", &body.mode).await?;
    Ok(StatusCode::NO_CONTENT)
}

async fn set_household_role(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(body): Json<HouseholdRoleUpdate>,
) -> Result<StatusCode, ApiError> {
    let user = resolve_user(&state.pool, &bearer_token(&headers)?).await?;
    require_admin(&user)?;
    if !valid_role(&body.household_role) {
        return Err(ApiError::BadRequest(
            "role must be parent, child, or guest".into(),
        ));
    }
    validate_transfer_destination(&id)?;
    let changed =
        sqlx::query("UPDATE extensions SET household_role = ?, updated_at = ? WHERE id = ?")
            .bind(&body.household_role)
            .bind(Utc::now().to_rfc3339())
            .bind(&id)
            .execute(&state.pool)
            .await?;
    if changed.rows_affected() == 0 {
        return Err(ApiError::BadRequest("extension not found".into()));
    }
    sync_ext_policy(&state, &id).await;
    Ok(StatusCode::NO_CONTENT)
}

fn parse_status(s: &str) -> ExtensionStatus {
    match s {
        "pending" => ExtensionStatus::Pending,
        "active" => ExtensionStatus::Active,
        "failed" => ExtensionStatus::Failed,
        "disabled" => ExtensionStatus::Disabled,
        _ => ExtensionStatus::Failed,
    }
}

fn parse_dt(s: &str) -> chrono::DateTime<Utc> {
    chrono::DateTime::parse_from_rfc3339(s)
        .map(|d| d.with_timezone(&Utc))
        .unwrap_or_else(|_| Utc::now())
}

#[cfg(test)]
mod tests {
    use super::{router, valid_mode, valid_role};
    use crate::auth::{bootstrap_admin, create_member, login};
    use crate::config::Config;
    use crate::models::LoginRequest;
    use crate::state::AppState;
    use reqwest::StatusCode;
    use sqlx::sqlite::SqlitePoolOptions;

    struct TempDb(std::path::PathBuf);
    impl Drop for TempDb {
        fn drop(&mut self) {
            let _ = std::fs::remove_file(&self.0);
        }
    }

    #[test]
    fn house_modes_are_a_closed_set() {
        for m in ["normal", "dinner", "school", "bedtime", "away", "emergency"] {
            assert!(valid_mode(m), "{m}");
        }
        for m in ["", "party", "NORMAL", "awayy"] {
            assert!(!valid_mode(m), "{m}");
        }
    }

    #[test]
    fn household_roles_are_a_closed_set() {
        for r in ["parent", "child", "guest"] {
            assert!(valid_role(r), "{r}");
        }
        for r in ["", "admin", "kid"] {
            assert!(!valid_role(r), "{r}");
        }
    }

    #[tokio::test]
    async fn api_health_auth_rbac_and_house_modes() {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        crate::db::migrate(&pool).await.unwrap();

        let rt_path =
            std::env::temp_dir().join(format!("calld-api-rt-{}.sqlite3", uuid::Uuid::new_v4()));
        let _guard = TempDb(rt_path.clone());
        let cfg = Config {
            database_url: "sqlite::memory:".into(),
            realtime_db_path: rt_path.to_string_lossy().into_owned(),
            ari_url: "http://127.0.0.1:8088/ari".into(),
            ari_user: "calld".into(),
            ari_password: "strong-test-ari-password".into(),
            bind_addr: "127.0.0.1:0".into(),
            bootstrap_admin_user: "admin".into(),
            bootstrap_admin_password: "strong-admin-password".into(),
            sip_public_host: Some("192.168.1.10".into()),
            sip_port: 5060,
            sip_transport: "udp".into(),
            cdr_db_path: None,
            cors_allowed_origins: vec![],
            allow_default_secrets: false,
            ami: crate::ami::AmiConfig {
                host: "127.0.0.1".into(),
                port: 65534,
                user: "calld".into(),
                secret: "strong-ami-secret".into(),
            },
        };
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
        create_member(&pool, &admin, "kid", "kidpass123", None)
            .await
            .unwrap();

        let state = AppState::new(pool, cfg).await.unwrap();
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let server = tokio::spawn(async move {
            let _ = axum::serve(listener, router(state)).await;
        });

        let client = reqwest::Client::new();
        let base = format!("http://{addr}");

        let health = client.get(format!("{base}/health")).send().await.unwrap();
        assert_eq!(health.status(), StatusCode::OK);

        let admin_login = client
            .post(format!("{base}/api/v1/auth/login"))
            .json(&serde_json::json!({"username": "admin", "password": "strong-admin-password"}))
            .send()
            .await
            .unwrap();
        assert_eq!(admin_login.status(), StatusCode::OK);
        let admin_token = admin_login.json::<serde_json::Value>().await.unwrap()["token"]
            .as_str()
            .unwrap()
            .to_string();

        let kid_login = client
            .post(format!("{base}/api/v1/auth/login"))
            .json(&serde_json::json!({"username": "kid", "password": "kidpass123"}))
            .send()
            .await
            .unwrap();
        let kid_token = kid_login.json::<serde_json::Value>().await.unwrap()["token"]
            .as_str()
            .unwrap()
            .to_string();

        // Member cannot change house mode
        let forbidden = client
            .post(format!("{base}/api/v1/house"))
            .bearer_auth(&kid_token)
            .json(&serde_json::json!({"mode": "dinner"}))
            .send()
            .await
            .unwrap();
        assert_eq!(forbidden.status(), StatusCode::FORBIDDEN);

        // Admin can provision extension and update house mode
        let ext = client
            .post(format!("{base}/api/v1/extensions"))
            .bearer_auth(&admin_token)
            .json(&serde_json::json!({"id": "1009", "display_name": "Study"}))
            .send()
            .await
            .unwrap();
        assert_eq!(ext.status(), StatusCode::OK);

        let house = client
            .post(format!("{base}/api/v1/house"))
            .bearer_auth(&admin_token)
            .json(&serde_json::json!({"mode": "bedtime"}))
            .send()
            .await
            .unwrap();
        assert_eq!(house.status(), StatusCode::NO_CONTENT);

        let current_house = client
            .get(format!("{base}/api/v1/house"))
            .bearer_auth(&kid_token)
            .send()
            .await
            .unwrap()
            .json::<serde_json::Value>()
            .await
            .unwrap();
        assert_eq!(current_house["mode"], "bedtime");

        server.abort();
    }
}
