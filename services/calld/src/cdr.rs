use chrono::Utc;
use sqlx::SqlitePool;
use std::path::Path;
use uuid::Uuid;

/// Backfill call_records from Asterisk CDR sqlite when ARI missed events.
pub async fn reconcile_from_cdr(app_pool: &SqlitePool, cdr_path: &str) -> anyhow::Result<u32> {
    if !Path::new(cdr_path).exists() {
        return Ok(0);
    }
    let url = format!("sqlite:{}?mode=ro", cdr_path);
    let cdr_pool = sqlx::sqlite::SqlitePool::connect(&url).await?;
    let rows = match sqlx::query_as::<_, (String, String, String, String, String, i64)>(
        r#"
        SELECT uniqueid, src, dst, start, answer, duration
        FROM cdr
        ORDER BY start DESC
        LIMIT 200
        "#,
    )
    .fetch_all(&cdr_pool)
    .await
    {
        Ok(r) => r,
        Err(e) => {
            tracing::debug!("cdr table read: {e}");
            cdr_pool.close().await;
            return Ok(0);
        }
    };

    let mut updated = 0u32;
    for (unique_id, caller, callee, started, answered, duration) in rows {
        let disposition = if answered.is_empty() || answered == "0000-00-00 00:00:00" {
            "no_answer"
        } else {
            "answered"
        };
        let id = Uuid::new_v4().to_string();
        // End time is start + duration from the CDR itself. Using "now"
        // re-stamped ended_at on every 2-minute reconcile pass, so old
        // calls kept moving into the present.
        let ended = parse_cdr_time(&started)
            .map(|start| {
                (start + chrono::Duration::seconds(duration)).to_rfc3339()
            })
            .unwrap_or_else(|| Utc::now().to_rfc3339());
        let res = sqlx::query(
            r#"
            INSERT INTO call_records (id, unique_id, caller, callee, started_at, answered_at, ended_at, disposition, duration_secs)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(unique_id) DO UPDATE SET
              answered_at = COALESCE(excluded.answered_at, call_records.answered_at),
              ended_at = COALESCE(excluded.ended_at, call_records.ended_at),
              disposition = excluded.disposition,
              duration_secs = excluded.duration_secs
            "#,
        )
        .bind(&id)
        .bind(&unique_id)
        .bind(&caller)
        .bind(&callee)
        .bind(&started)
        .bind(if answered.is_empty() { None } else { Some(answered) })
        .bind(&ended)
        .bind(disposition)
        .bind(duration)
        .execute(app_pool)
        .await?;
        if res.rows_affected() > 0 {
            updated += 1;
        }
    }
    cdr_pool.close().await;
    Ok(updated)
}

fn parse_cdr_time(raw: &str) -> Option<chrono::DateTime<Utc>> {
    // Asterisk CDR writes "YYYY-MM-DD HH:MM:SS" (local) or RFC3339.
    if let Ok(dt) = chrono::DateTime::parse_from_rfc3339(raw) {
        return Some(dt.with_timezone(&Utc));
    }
    chrono::NaiveDateTime::parse_from_str(raw, "%Y-%m-%d %H:%M:%S")
        .ok()
        .map(|naive| naive.and_utc())
}

pub fn spawn_cdr_loop(pool: SqlitePool, cdr_path: String) {
    tokio::spawn(async move {
        loop {
            if let Err(e) = reconcile_from_cdr(&pool, &cdr_path).await {
                tracing::debug!("cdr reconcile: {e}");
            }
            tokio::time::sleep(std::time::Duration::from_secs(120)).await;
        }
    });
}
