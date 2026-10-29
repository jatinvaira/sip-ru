mod ami;
mod ari;
mod auth;
mod cdr;
mod config;
mod db;
mod error;
mod models;
mod provision;
mod routes;
mod state;

use anyhow::Context;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::from_default_env())
        .init();

    let config = config::Config::from_env()?;
    config.validate_security()?;
    let pool = db::connect(&config.database_url).await?;
    db::migrate(&pool).await?;
    auth::bootstrap_admin(&pool, &config).await?;

    let shared = state::AppState::new(pool, config).await?;
    routes::resync_policy(&shared).await;
    let bind_addr = shared.config.bind_addr.clone();
    ari::spawn_listener(shared.clone());
    if let Some(cdr_path) = shared.config.cdr_db_path.clone() {
        cdr::spawn_cdr_loop(shared.pool.clone(), cdr_path);
    }

    let app = routes::router(shared);
    let listener = tokio::net::TcpListener::bind(&bind_addr)
        .await
        .with_context(|| format!("bind {}", bind_addr))?;
    tracing::info!("calld listening on {}", bind_addr);
    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await?;
    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            sig.recv().await;
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
    tracing::info!("shutdown signal received, draining connections");
}
