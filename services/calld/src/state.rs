use crate::config::Config;
use sqlx::SqlitePool;
use std::sync::Arc;
use tokio::sync::broadcast;

#[derive(Clone)]
pub struct AppState {
    pub pool: SqlitePool,
    pub config: Config,
    pub events: broadcast::Sender<String>,
}

impl AppState {
    pub async fn new(pool: SqlitePool, config: Config) -> anyhow::Result<Arc<Self>> {
        let (events, _) = broadcast::channel(256);
        let realtime = config.realtime_db_path.clone();
        if let Err(e) = std::fs::create_dir_all(
            std::path::Path::new(&realtime)
                .parent()
                .unwrap_or(std::path::Path::new(".")),
        ) {
            tracing::debug!("realtime parent dir: {e}");
        }
        if let Err(e) = crate::provision::ensure_realtime_schema(std::path::Path::new(&realtime))
            .await
        {
            tracing::warn!("realtime schema init: {e}");
        }
        // Dialplan MixMonitor target (shared ./data volume with Asterisk).
        if let Some(parent) = std::path::Path::new(&realtime).parent() {
            let _ = std::fs::create_dir_all(parent.join("recordings"));
        }
        Ok(Arc::new(Self {
            pool,
            config,
            events,
        }))
    }
}
