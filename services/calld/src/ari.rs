use crate::state::AppState;
use chrono::Utc;
use serde_json::Value;
use sqlx::SqlitePool;
use uuid::Uuid;

pub fn spawn_listener(state: std::sync::Arc<AppState>) {
    tokio::spawn(async move {
        loop {
            if let Err(e) = poll_ari_events(state.clone()).await {
                tracing::warn!("ari loop ended: {e}");
            }
            tokio::time::sleep(std::time::Duration::from_secs(5)).await;
        }
    });
}

async fn poll_ari_events(state: std::sync::Arc<AppState>) -> anyhow::Result<()> {
    let client = reqwest::Client::new();
    register_stasis_app(&client, &state).await?;
    loop {
        let resp = client
            .get(format!(
                "{}/applications/calld/events",
                state.config.ari_url.trim_end_matches('/')
            ))
            .basic_auth(&state.config.ari_user, Some(&state.config.ari_password))
            .timeout(std::time::Duration::from_secs(30))
            .send()
            .await;
        match resp {
            Ok(r) if r.status().is_success() => {
                if let Ok(events) = r.json::<Vec<Value>>().await {
                    for ev in events {
                        handle_event(&state.pool, &state.events, &ev).await;
                    }
                }
            }
            Ok(r) => tracing::debug!("ari poll status {}", r.status()),
            Err(e) => tracing::debug!("ari poll error: {e}"),
        }
        tokio::time::sleep(std::time::Duration::from_secs(2)).await;
    }
}

async fn register_stasis_app(client: &reqwest::Client, state: &AppState) -> anyhow::Result<()> {
    let _ = client
        .post(format!(
            "{}/applications/calld/subscription",
            state.config.ari_url.trim_end_matches('/')
        ))
        .basic_auth(&state.config.ari_user, Some(&state.config.ari_password))
        .json(&serde_json::json!({ "eventSource": "channel:" }))
        .send()
        .await;
    Ok(())
}

async fn handle_event(
    pool: &SqlitePool,
    bus: &tokio::sync::broadcast::Sender<String>,
    ev: &Value,
) {
    let kind = ev.get("type").and_then(|t| t.as_str()).unwrap_or("");
    let _ = bus.send(ev.to_string());
    match kind {
        "ChannelCreated" => reconcile_channel_created(pool, ev).await,
        "ChannelStateChange" => reconcile_channel_state(pool, ev).await,
        "ChannelDestroyed" | "StasisEnd" => reconcile_channel_ended(pool, ev).await,
        _ => {}
    }
}

fn channel_meta(ev: &Value) -> (String, String, String) {
    let channel = ev.get("channel");
    let unique_id = channel
        .and_then(|c| c.get("id"))
        .and_then(|v| v.as_str())
        .map(|s| s.to_string())
        .unwrap_or_else(|| Uuid::new_v4().to_string());
    let caller = channel
        .and_then(|c| c.get("caller"))
        .and_then(|c| c.get("number"))
        .and_then(|v| v.as_str())
        .unwrap_or("unknown")
        .to_string();
    let name = channel
        .and_then(|c| c.get("name"))
        .and_then(|v| v.as_str())
        .unwrap_or("");
    let callee = name
        .split('/')
        .nth(1)
        .unwrap_or("unknown")
        .split('-')
        .next()
        .unwrap_or("unknown")
        .to_string();
    (unique_id, caller, callee)
}

async fn reconcile_channel_created(pool: &SqlitePool, ev: &Value) {
    let (unique_id, caller, callee) = channel_meta(ev);
    let now = Utc::now().to_rfc3339();
    let id = Uuid::new_v4().to_string();
    let _ = sqlx::query(
        r#"
        INSERT INTO call_records (id, unique_id, caller, callee, started_at, disposition, duration_secs)
        VALUES (?, ?, ?, ?, ?, 'ringing', 0)
        ON CONFLICT(unique_id) DO NOTHING
        "#,
    )
    .bind(&id)
    .bind(unique_id)
    .bind(caller)
    .bind(callee)
    .bind(&now)
    .execute(pool)
    .await;
}

async fn reconcile_channel_state(pool: &SqlitePool, ev: &Value) {
    let state = ev
        .get("channel")
        .and_then(|c| c.get("state"))
        .and_then(|v| v.as_str())
        .unwrap_or("");
    if state != "Up" {
        return;
    }
    let (unique_id, _, _) = channel_meta(ev);
    let now = Utc::now().to_rfc3339();
    let _ = sqlx::query(
        r#"
        UPDATE call_records
        SET answered_at = ?, disposition = 'answered'
        WHERE unique_id = ? AND answered_at IS NULL
        "#,
    )
    .bind(&now)
    .bind(unique_id)
    .execute(pool)
    .await;
}

async fn reconcile_channel_ended(pool: &SqlitePool, ev: &Value) {
    let (unique_id, caller, callee) = channel_meta(ev);
    let now = Utc::now().to_rfc3339();
    let id = Uuid::new_v4().to_string();
    let _ = sqlx::query(
        r#"
        INSERT INTO call_records (id, unique_id, caller, callee, started_at, ended_at, disposition, duration_secs)
        VALUES (?, ?, ?, ?, ?, ?, 'ended', 0)
        ON CONFLICT(unique_id) DO UPDATE SET
          ended_at = excluded.ended_at,
          duration_secs = CASE
            WHEN call_records.answered_at IS NOT NULL THEN
              CAST((julianday(excluded.ended_at) - julianday(call_records.answered_at)) * 86400 AS INTEGER)
            ELSE 0
          END
        "#,
    )
    .bind(&id)
    .bind(unique_id)
    .bind(caller)
    .bind(callee)
    .bind(&now)
    .bind(&now)
    .execute(pool)
    .await;
}
