use std::env;

#[derive(Clone, Debug)]
pub struct Config {
    pub database_url: String,
    pub realtime_db_path: String,
    pub ari_url: String,
    pub ari_user: String,
    pub ari_password: String,
    pub bind_addr: String,
    pub bootstrap_admin_user: String,
    pub bootstrap_admin_password: String,
    pub sip_public_host: Option<String>,
    pub sip_port: u16,
    pub sip_transport: String,
    pub cdr_db_path: Option<String>,
    pub ami: crate::ami::AmiConfig,
}

impl Config {
    pub fn from_env() -> anyhow::Result<Self> {
        Ok(Self {
            database_url: env::var("DATABASE_URL")
                .unwrap_or_else(|_| "sqlite:./calld.db?mode=rwc".into()),
            realtime_db_path: env::var("REALTIME_DB_PATH")
                .unwrap_or_else(|_| "./realtime.sqlite3".into()),
            ari_url: env::var("ARI_URL").unwrap_or_else(|_| "http://127.0.0.1:8088/ari".into()),
            ari_user: env::var("ARI_USER").unwrap_or_else(|_| "calld".into()),
            ari_password: env::var("ARI_PASSWORD").unwrap_or_else(|_| "changeme".into()),
            bind_addr: env::var("BIND_ADDR").unwrap_or_else(|_| "127.0.0.1:8090".into()),
            bootstrap_admin_user: env::var("BOOTSTRAP_ADMIN_USER")
                .unwrap_or_else(|_| "admin".into()),
            bootstrap_admin_password: env::var("BOOTSTRAP_ADMIN_PASSWORD")
                .unwrap_or_else(|_| "changeme-admin".into()),
            sip_public_host: env::var("SIP_PUBLIC_HOST").ok(),
            sip_port: env::var("SIP_PORT")
                .ok()
                .and_then(|s| s.parse().ok())
                .unwrap_or(5060),
            sip_transport: env::var("SIP_TRANSPORT").unwrap_or_else(|_| "udp".into()),
            cdr_db_path: env::var("CDR_DB_PATH").ok(),
            ami: crate::ami::AmiConfig {
                host: env::var("AMI_HOST").unwrap_or_else(|_| "127.0.0.1".into()),
                port: env::var("AMI_PORT")
                    .ok()
                    .and_then(|s| s.parse().ok())
                    .unwrap_or(5038),
                user: env::var("AMI_USER").unwrap_or_else(|_| "calld".into()),
                secret: env::var("AMI_SECRET").unwrap_or_else(|_| "changeme-ami".into()),
            },
        })
    }
}
