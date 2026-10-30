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
    pub cors_allowed_origins: Vec<String>,
    pub allow_default_secrets: bool,
    pub ami: crate::ami::AmiConfig,
}

impl Config {
    pub fn from_env() -> anyhow::Result<Self> {
        let cors_allowed_origins = env::var("CORS_ALLOWED_ORIGINS")
            .unwrap_or_default()
            .split(',')
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();
        let allow_default_secrets = matches!(
            env::var("ALLOW_DEFAULT_SECRETS")
                .unwrap_or_default()
                .to_ascii_lowercase()
                .as_str(),
            "1" | "true" | "yes"
        );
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
            cors_allowed_origins,
            allow_default_secrets,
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

    pub fn has_default_secrets(&self) -> bool {
        let is_placeholder = |val: &str| {
            matches!(
                val,
                "changeme"
                    | "change-me"
                    | "changeme-admin"
                    | "change-me-admin"
                    | "changeme-ami"
                    | "change-me-ami-secret"
                    | "change-me-use-openssl-rand-hex-32"
            )
        };
        is_placeholder(&self.ari_password)
            || is_placeholder(&self.bootstrap_admin_password)
            || is_placeholder(&self.ami.secret)
    }

    pub fn is_loopback_bind(&self) -> bool {
        self.bind_addr.starts_with("127.0.0.1:")
            || self.bind_addr.starts_with("[::1]:")
            || self.bind_addr.starts_with("localhost:")
    }

    pub fn validate_security(&self) -> anyhow::Result<()> {
        if !self.has_default_secrets() {
            return Ok(());
        }
        if !self.is_loopback_bind() && !self.allow_default_secrets {
            anyhow::bail!(
                "refusing to bind {} with default placeholder secrets; set ARI_PASSWORD, BOOTSTRAP_ADMIN_PASSWORD, and AMI_SECRET (or ALLOW_DEFAULT_SECRETS=true for dev)",
                self.bind_addr
            );
        }
        tracing::warn!(
            "default placeholder secrets are active on {}; rotate them before non-loopback use",
            self.bind_addr
        );
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::Config;

    fn sample_config(bind_addr: &str, secret: &str) -> Config {
        Config {
            database_url: "sqlite::memory:".into(),
            realtime_db_path: "./realtime.sqlite3".into(),
            ari_url: "http://127.0.0.1:8088/ari".into(),
            ari_user: "calld".into(),
            ari_password: secret.into(),
            bind_addr: bind_addr.into(),
            bootstrap_admin_user: "admin".into(),
            bootstrap_admin_password: secret.into(),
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
                secret: secret.into(),
            },
        }
    }

    #[test]
    fn rejects_default_secrets_on_non_loopback_bind() {
        let cfg = sample_config("0.0.0.0:8090", "changeme");
        assert!(cfg.validate_security().is_err());
    }

    #[test]
    fn allows_default_secrets_on_loopback_or_override() {
        assert!(sample_config("127.0.0.1:8090", "changeme")
            .validate_security()
            .is_ok());

        let mut cfg = sample_config("0.0.0.0:8090", "changeme");
        cfg.allow_default_secrets = true;
        assert!(cfg.validate_security().is_ok());
    }

    #[test]
    fn allows_strong_secrets_on_non_loopback() {
        let cfg = sample_config("0.0.0.0:8090", "s3cr3t-random-token-value-99");
        assert!(cfg.validate_security().is_ok());
    }
}
