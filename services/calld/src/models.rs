use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
#[sqlx(type_name = "TEXT")]
#[sqlx(rename_all = "lowercase")]
pub enum UserRole {
    Admin,
    Member,
}

#[derive(Debug, Clone, Serialize, Deserialize, sqlx::Type, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
#[sqlx(type_name = "TEXT")]
#[sqlx(rename_all = "lowercase")]
pub enum ExtensionStatus {
    Pending,
    Active,
    Failed,
    Disabled,
}

#[derive(Debug, FromRow, Serialize)]
pub struct User {
    pub id: Uuid,
    pub username: String,
    pub role: UserRole,
    pub extension_id: Option<String>,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, FromRow, Serialize)]
pub struct Extension {
    pub id: String,
    pub display_name: String,
    pub status: ExtensionStatus,
    pub owner_user_id: Option<Uuid>,
    pub household_role: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Serialize)]
pub struct HouseState {
    pub mode: String,
    pub away_destination: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct HouseModeUpdate {
    pub mode: String,
    pub away_destination: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct HouseholdRoleUpdate {
    pub household_role: String,
}

#[derive(Debug, FromRow, Serialize)]
pub struct Contact {
    pub id: Uuid,
    pub name: String,
    pub extension_id: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, FromRow, Serialize)]
pub struct CallRecord {
    pub id: Uuid,
    pub unique_id: String,
    pub caller: String,
    pub callee: String,
    pub started_at: DateTime<Utc>,
    pub answered_at: Option<DateTime<Utc>>,
    pub ended_at: Option<DateTime<Utc>>,
    pub disposition: String,
    pub duration_secs: i64,
}

#[derive(Debug, FromRow)]
pub struct AuditEvent {
    pub id: Uuid,
    pub user_id: Option<Uuid>,
    pub action: String,
    pub detail: String,
    pub created_at: DateTime<Utc>,
}

#[derive(Debug, Deserialize)]
pub struct LoginRequest {
    pub username: String,
    pub password: String,
}

#[derive(Debug, Serialize)]
pub struct LoginResponse {
    pub token: String,
    pub user: User,
}

#[derive(Debug, Deserialize)]
pub struct CreateExtensionRequest {
    pub id: String,
    pub display_name: String,
    pub owner_username: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CreateMemberRequest {
    pub username: String,
    pub password: String,
    pub extension_id: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct SipConfigResponse {
    pub domain: Option<String>,
    pub port: u16,
    pub transport: String,
}

#[derive(Debug, Serialize)]
pub struct RecordingPolicyResponse {
    pub enabled: bool,
    pub retention_days: i64,
    pub storage_path: String,
}

#[derive(Debug, Deserialize)]
pub struct RecordingPolicyUpdate {
    pub enabled: bool,
    pub retention_days: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct TransferRequest {
    pub destination: String,
}

#[derive(Debug, Deserialize)]
pub struct ForwardRequest {
    pub mode: String,
    pub destination: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct PresenceEntry {
    pub extension_id: String,
    pub registered: bool,
    pub contact: Option<String>,
}
