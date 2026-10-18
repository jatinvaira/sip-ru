use crate::state::AppState;
use chrono::Utc;
use futures_util::StreamExt;
use serde_json::Value;
use sqlx::SqlitePool;
use uuid::Uuid;

pub fn spawn_listener(state: std::sync::Arc<AppState>) {
    tokio::spawn(async move {
        loop {
            if let Err(e) = stream_ari_events(state.clone()).await {
                tracing::warn!("ari stream ended: {e}");
            }
            tokio::time::sleep(std::time::Duration::from_secs(5)).await;
        }
    });
}

/// ARI events are a websocket, not a REST poll: the old code GET-polled
/// /applications/calld/events (which doesn't exist) every 2s forever.
/// subscribeAll delivers channel events even though our dialplan never
/// puts channels into a Stasis app.
async fn stream_ari_events(state: std::sync::Arc<AppState>) -> anyhow::Result<()> {
    let http_base = state.config.ari_url.trim_end_matches('/');
    let ws_base = http_base
        .replacen("https://", "wss://", 1)
        .replacen("http://", "ws://", 1);
    // ARI base already ends in /ari; events live at /ari/events.
    let url = format!("{ws_base}/events?app=calld&subscribeAll=true");

    let credentials = base64_encode(&format!(
        "{}:{}",
        state.config.ari_user, state.config.ari_password
    ));
    let request = tokio_tungstenite::tungstenite::http::Request::builder()
        .uri(&url)
        .header("Authorization", format!("Basic {credentials}"))
        .header("Host", "asterisk")
        .header("Connection", "Upgrade")
        .header("Upgrade", "websocket")
        .header("Sec-WebSocket-Version", "13")
        .header(
            "Sec-WebSocket-Key",
            tokio_tungstenite::tungstenite::handshake::client::generate_key(),
        )
        .body(())?;

    let (mut socket, _) = tokio_tungstenite::connect_async(request).await?;
    tracing::info!("ARI event stream connected");
    while let Some(msg) = socket.next().await {
        let msg = msg?;
        if !msg.is_text() {
            continue;
        }
        let text = msg.into_text()?;
        if let Ok(ev) = serde_json::from_str::<Value>(&text) {
            handle_event(&state.pool, &state.events, &ev).await;
        }
    }
    Ok(())
}

fn base64_encode(input: &str) -> String {
    use base64::Engine;
    base64::engine::general_purpose::STANDARD.encode(input.as_bytes())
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
    // Prefer the dialplan extension (the actual callee); the channel
    // name's endpoint is the *caller's* device for inbound channels.
    let callee = channel
        .and_then(|c| c.get("dialplan"))
        .and_then(|d| d.get("exten"))
        .and_then(|v| v.as_str())
        .filter(|s| !s.is_empty() && *s != "s")
        .map(|s| s.to_string())
        .unwrap_or_else(|| {
            let name = channel
                .and_then(|c| c.get("name"))
                .and_then(|v| v.as_str())
                .unwrap_or("");
            name.split('/')
                .nth(1)
                .unwrap_or("unknown")
                .split('-')
                .next()
                .unwrap_or("unknown")
                .to_string()
        });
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
          disposition = CASE
            WHEN call_records.answered_at IS NOT NULL THEN 'answered'
            ELSE 'no_answer'
          END,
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
