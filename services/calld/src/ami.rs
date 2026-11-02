use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;

/// Minimal AMI client: writes dialplan policy into Asterisk's AstDB
/// (family/dnd/<ext>, family/fwd/<ext>, family/fwddest/<ext>,
/// family/role/<ext>, family/mode) so extensions.conf can enforce it.
#[derive(Clone, Debug)]
pub struct AmiConfig {
    pub host: String,
    pub port: u16,
    pub user: String,
    pub secret: String,
}

pub async fn db_put(cfg: &AmiConfig, family: &str, key: &str, val: &str) -> anyhow::Result<()> {
    ami_command(
        cfg,
        &format!("Action: Command\r\nCommand: database put {family} {key} {val}\r\n\r\n"),
    )
    .await
}

pub async fn db_del(cfg: &AmiConfig, family: &str, key: &str) -> anyhow::Result<()> {
    ami_command(
        cfg,
        &format!("Action: Command\r\nCommand: database del {family} {key}\r\n\r\n"),
    )
    .await
}

async fn ami_command(cfg: &AmiConfig, action: &str) -> anyhow::Result<()> {
    let mut stream = TcpStream::connect((cfg.host.as_str(), cfg.port)).await?;
    let mut buf = [0u8; 4096];
    let _ = stream.read(&mut buf).await?; // banner
    let login = format!(
        "Action: Login\r\nUsername: {}\r\nSecret: {}\r\nEvents: off\r\n\r\n",
        cfg.user, cfg.secret
    );
    stream.write_all(login.as_bytes()).await?;
    let _ = stream.read(&mut buf).await?;
    stream.write_all(action.as_bytes()).await?;
    let _ = stream.read(&mut buf).await?;
    stream.write_all(b"Action: Logoff\r\n\r\n").await.ok();
    Ok(())
}

/// Push one extension's full policy; failures are logged, never fatal:
/// calld's own DB remains the source of truth and startup re-syncs.
pub async fn sync_extension(
    cfg: &AmiConfig,
    ext: &str,
    dnd: bool,
    forward_mode: &str,
    forward_dest: Option<&str>,
    role: &str,
) {
    let results = [
        db_put(
            cfg,
            "family",
            &format!("dnd/{ext}"),
            if dnd { "1" } else { "0" },
        )
        .await,
        db_put(cfg, "family", &format!("fwd/{ext}"), forward_mode).await,
        db_put(cfg, "family", &format!("role/{ext}"), role).await,
        match forward_dest {
            Some(d) if forward_mode != "off" => {
                db_put(cfg, "family", &format!("fwddest/{ext}"), d).await
            }
            _ => db_del(cfg, "family", &format!("fwddest/{ext}")).await,
        },
    ];
    for r in results {
        if let Err(e) = r {
            tracing::warn!("AMI policy sync for {ext}: {e}");
        }
    }
}

pub async fn sync_mode(cfg: &AmiConfig, mode: &str) {
    if let Err(e) = db_put(cfg, "family", "mode", mode).await {
        tracing::warn!("AMI mode sync: {e}");
    }
}
