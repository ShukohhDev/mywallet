mod auth;
mod db;

use axum::{
    extract::{Path, State},
    http::{header, HeaderMap, Method, StatusCode},
    routing::{get, patch, post},
    Json, Router,
};
use chrono::Utc;
use finance_core::{calculate_sweep_core, CategoryInput, ExpenseInput, SweepSummary};
use serde::{Deserialize, Serialize};
use sqlx::{Row, SqlitePool};
use std::{env, net::SocketAddr};
use tower_http::cors::{AllowOrigin, CorsLayer};

#[derive(Clone)]
struct AppState {
    pool: SqlitePool,
    jwt_secret: String,
}

#[derive(Deserialize)]
struct AuthRequest {
    username: String,
    password: String,
}

#[derive(Deserialize)]
struct ChangePasswordRequest {
    #[serde(rename = "oldPassword")]
    old_password: String,
    #[serde(rename = "newPassword")]
    new_password: String,
}

#[derive(Serialize)]
struct ErrorDetail {
    code: String,
    message: String,
}

#[derive(Serialize)]
struct ErrorBody {
    success: bool,
    error: ErrorDetail,
}

#[derive(Deserialize)]
struct PushSyncRequest {
    data: serde_json::Value,
}

#[derive(Deserialize)]
struct CreateReportRequest {
    #[serde(rename = "type")]
    report_type: String,
    page: Option<String>,
    message: String,
}

#[derive(Deserialize)]
struct UpdateReportRequest {
    status: Option<String>,
    #[serde(rename = "adminReply")]
    admin_reply: Option<String>,
}

#[derive(Deserialize)]
struct UpdateRoleRequest {
    role: String,
}

#[derive(Deserialize)]
struct SweepRequest {
    categories: Vec<CategoryInput>,
    expenses: Vec<ExpenseInput>,
    allowance: f64,
    #[serde(rename = "fromISO")]
    from_iso: String,
    #[serde(rename = "toISO")]
    to_iso: String,
}

fn json_error(
    status: StatusCode,
    code: impl Into<String>,
    msg: impl Into<String>,
) -> (StatusCode, Json<ErrorBody>) {
    (
        status,
        Json(ErrorBody {
            success: false,
            error: ErrorDetail {
                code: code.into(),
                message: msg.into(),
            },
        }),
    )
}

fn is_valid_username(name: &str) -> bool {
    let len = name.chars().count();
    (3..=24).contains(&len)
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.' | '#' | ' '))
}

fn is_valid_status(status: &str) -> bool {
    matches!(status, "baru" | "diproses" | "selesai")
}

fn require_claims(
    state: &AppState,
    headers: &HeaderMap,
) -> Result<auth::Claims, (StatusCode, Json<ErrorBody>)> {
    let auth_header = headers
        .get(header::AUTHORIZATION)
        .and_then(|v| v.to_str().ok());
    let Some(token) = auth::extract_bearer_token(auth_header) else {
        return Err(json_error(
            StatusCode::UNAUTHORIZED,
            "UNAUTHORIZED",
            "Token autentikasi tidak ditemukan.",
        ));
    };
    auth::decode_access_token(&state.jwt_secret, token)
        .map_err(|msg| json_error(StatusCode::UNAUTHORIZED, "INVALID_TOKEN", msg))
}

fn require_admin(
    state: &AppState,
    headers: &HeaderMap,
) -> Result<auth::Claims, (StatusCode, Json<ErrorBody>)> {
    let claims = require_claims(state, headers)?;
    if claims.role != "admin" {
        return Err(json_error(
            StatusCode::FORBIDDEN,
            "FORBIDDEN",
            "Akses khusus administrator.",
        ));
    }
    Ok(claims)
}

async fn health_check() -> Json<serde_json::Value> {
    Json(serde_json::json!({
        "status": "ok",
        "backend": "rust-axum",
        "timestamp": Utc::now().to_rfc3339()
    }))
}

async fn register(
    State(state): State<AppState>,
    Json(req): Json<AuthRequest>,
) -> Result<(StatusCode, Json<serde_json::Value>), (StatusCode, Json<ErrorBody>)> {
    let username = req.username.trim();
    if !is_valid_username(username) {
        return Err(json_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Nama pengguna harus 3-24 karakter (huruf, angka, spasi, _, -, ., #).",
        ));
    }
    if req.password.chars().count() < 8 {
        return Err(json_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Kata sandi minimal 8 karakter.",
        ));
    }

    let existing = sqlx::query("SELECT 1 FROM users WHERE lower(username) = lower(?)")
        .bind(username)
        .fetch_optional(&state.pool)
        .await
        .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal memeriksa akun."))?;

    if existing.is_some() {
        return Err(json_error(
            StatusCode::CONFLICT,
            "USERNAME_TAKEN",
            "Nama pengguna sudah terdaftar.",
        ));
    }

    let password_hash = auth::hash_password(&req.password)
        .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "HASH_ERROR", "Gagal mengenkripsi sandi."))?;
    let now = Utc::now().to_rfc3339();

    sqlx::query(
        "INSERT INTO users (username, password_hash, role, created_at) VALUES (?, ?, 'user', ?)",
    )
    .bind(username)
    .bind(password_hash)
    .bind(&now)
    .execute(&state.pool)
    .await
    .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal menyimpan akun."))?;

    let _ = sqlx::query(
        "INSERT INTO activity_logs (username, action, description, created_at) VALUES (?, 'REGISTER', 'Pendaftaran akun berhasil.', ?)",
    )
    .bind(username)
    .bind(&now)
    .execute(&state.pool)
    .await;

    let token = auth::create_access_token(&state.jwt_secret, username, "user")
        .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "TOKEN_ERROR", "Gagal membuat token."))?;

    Ok((
        StatusCode::CREATED,
        Json(serde_json::json!({
            "success": true,
            "token": token,
            "user": { "username": username, "role": "user", "created_at": now }
        })),
    ))
}

async fn login(
    State(state): State<AppState>,
    Json(req): Json<AuthRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<ErrorBody>)> {
    let username = req.username.trim();
    let row = sqlx::query(
        "SELECT username, password_hash, role, created_at FROM users WHERE lower(username) = lower(?)",
    )
    .bind(username)
    .fetch_optional(&state.pool)
    .await
    .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal membaca akun."))?;

    let Some(row) = row else {
        return Err(json_error(
            StatusCode::UNAUTHORIZED,
            "INVALID_CREDENTIALS",
            "Nama pengguna atau kata sandi tidak cocok.",
        ));
    };

    let stored_username: String = row.get("username");
    let stored_hash: String = row.get("password_hash");
    let stored_role: String = row.get("role");
    let created_at: String = row.get("created_at");

    if !auth::verify_password(&req.password, &stored_hash) {
        return Err(json_error(
            StatusCode::UNAUTHORIZED,
            "INVALID_CREDENTIALS",
            "Nama pengguna atau kata sandi tidak cocok.",
        ));
    }

    let now = Utc::now().to_rfc3339();
    let _ = sqlx::query("UPDATE users SET last_login = ? WHERE username = ?")
        .bind(&now)
        .bind(&stored_username)
        .execute(&state.pool)
        .await;

    let token = auth::create_access_token(&state.jwt_secret, &stored_username, &stored_role)
        .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "TOKEN_ERROR", "Gagal membuat token."))?;

    Ok(Json(serde_json::json!({
        "success": true,
        "token": token,
        "user": {
            "username": stored_username,
            "role": stored_role,
            "created_at": created_at
        }
    })))
}

async fn change_password(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<ChangePasswordRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<ErrorBody>)> {
    let claims = require_claims(&state, &headers)?;
    if req.new_password.chars().count() < 8 {
        return Err(json_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Kata sandi baru minimal 8 karakter.",
        ));
    }

    let row = sqlx::query("SELECT password_hash FROM users WHERE username = ?")
        .bind(&claims.sub)
        .fetch_optional(&state.pool)
        .await
        .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal membaca akun."))?;

    let Some(row) = row else {
        return Err(json_error(StatusCode::NOT_FOUND, "NOT_FOUND", "Akun tidak ditemukan."));
    };

    let stored_hash: String = row.get("password_hash");
    if !auth::verify_password(&req.old_password, &stored_hash) {
        return Err(json_error(
            StatusCode::UNAUTHORIZED,
            "INVALID_PASSWORD",
            "Kata sandi lama tidak sesuai.",
        ));
    }

    let new_hash = auth::hash_password(&req.new_password)
        .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "HASH_ERROR", "Gagal mengenkripsi sandi."))?;

    sqlx::query("UPDATE users SET password_hash = ? WHERE username = ?")
        .bind(new_hash)
        .bind(&claims.sub)
        .execute(&state.pool)
        .await
        .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal memperbarui sandi."))?;

    Ok(Json(serde_json::json!({ "success": true })))
}

async fn me(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<ErrorBody>)> {
    let claims = require_claims(&state, &headers)?;
    Ok(Json(serde_json::json!({
        "success": true,
        "user": { "username": claims.sub, "role": claims.role }
    })))
}

async fn push_sync(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<PushSyncRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<ErrorBody>)> {
    let claims = require_claims(&state, &headers)?;
    let now = Utc::now().to_rfc3339();
    let data_json = serde_json::to_string(&req.data)
        .map_err(|_| json_error(StatusCode::BAD_REQUEST, "VALIDATION_ERROR", "Format data tidak valid."))?;

    sqlx::query(
        r#"
        INSERT INTO user_data (username, data_json, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(username) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at
        "#,
    )
    .bind(&claims.sub)
    .bind(&data_json)
    .bind(&now)
    .execute(&state.pool)
    .await
    .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal menyimpan sinkronisasi."))?;

    Ok(Json(serde_json::json!({
        "success": true,
        "updated_at": now
    })))
}

async fn pull_sync(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<ErrorBody>)> {
    let claims = require_claims(&state, &headers)?;
    let row = sqlx::query("SELECT data_json, updated_at FROM user_data WHERE username = ?")
        .bind(&claims.sub)
        .fetch_optional(&state.pool)
        .await
        .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal memuat sinkronisasi."))?;

    let Some(row) = row else {
        return Ok(Json(serde_json::json!({
            "success": false,
            "error": "Belum ada data di server untuk akun ini.",
            "state": null
        })));
    };

    let data_json: String = row.get("data_json");
    let updated_at: String = row.get("updated_at");
    let parsed: serde_json::Value = serde_json::from_str(&data_json).unwrap_or(serde_json::Value::Null);

    Ok(Json(serde_json::json!({
        "success": true,
        "state": parsed,
        "updated_at": updated_at
    })))
}

async fn create_report(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<CreateReportRequest>,
) -> Result<(StatusCode, Json<serde_json::Value>), (StatusCode, Json<ErrorBody>)> {
    let claims = require_claims(&state, &headers)?;
    let message = req.message.trim();
    if message.is_empty() || message.chars().count() > 2000 {
        return Err(json_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Pesan laporan wajib diisi (maks 2000 karakter).",
        ));
    }
    let report_type = match req.report_type.as_str() {
        "Bug" | "Kritik" | "Saran" => req.report_type.as_str(),
        _ => "Saran",
    };
    let now = Utc::now().to_rfc3339();
    let id = format!("rep-{}", Utc::now().timestamp_millis());

    sqlx::query(
        "INSERT INTO user_reports (id, username, type, page, message, status, created_at) VALUES (?, ?, ?, ?, ?, 'baru', ?)",
    )
    .bind(&id)
    .bind(&claims.sub)
    .bind(report_type)
    .bind(req.page.as_deref())
    .bind(message)
    .bind(&now)
    .execute(&state.pool)
    .await
    .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal menyimpan laporan."))?;

    Ok((
        StatusCode::CREATED,
        Json(serde_json::json!({
            "success": true,
            "report": {
                "id": id,
                "username": claims.sub,
                "type": report_type,
                "page": req.page,
                "message": message,
                "status": "baru",
                "created_at": now
            }
        })),
    ))
}

async fn list_reports(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<ErrorBody>)> {
    let claims = require_claims(&state, &headers)?;
    let rows = if claims.role == "admin" {
        sqlx::query(
            "SELECT id, username, type, page, message, status, admin_reply, replied_at, created_at FROM user_reports ORDER BY created_at DESC LIMIT 200",
        )
        .fetch_all(&state.pool)
        .await
    } else {
        sqlx::query(
            "SELECT id, username, type, page, message, status, admin_reply, replied_at, created_at FROM user_reports WHERE username = ? ORDER BY created_at DESC LIMIT 200",
        )
        .bind(&claims.sub)
        .fetch_all(&state.pool)
        .await
    }
    .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal memuat laporan."))?;

    let reports: Vec<serde_json::Value> = rows
        .into_iter()
        .map(|r| {
            serde_json::json!({
                "id": r.get::<String, _>("id"),
                "username": r.get::<String, _>("username"),
                "type": r.get::<String, _>("type"),
                "page": r.get::<Option<String>, _>("page"),
                "message": r.get::<String, _>("message"),
                "status": r.get::<String, _>("status"),
                "admin_reply": r.get::<Option<String>, _>("admin_reply"),
                "replied_at": r.get::<Option<String>, _>("replied_at"),
                "created_at": r.get::<String, _>("created_at"),
            })
        })
        .collect();

    Ok(Json(serde_json::json!({ "success": true, "reports": reports })))
}

async fn update_report(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(req): Json<UpdateReportRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<ErrorBody>)> {
    require_admin(&state, &headers)?;
    if let Some(status) = req.status.as_deref() {
        if !is_valid_status(status) {
            return Err(json_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Status laporan harus baru, diproses, atau selesai.",
            ));
        }
        sqlx::query("UPDATE user_reports SET status = ? WHERE id = ?")
            .bind(status)
            .bind(&id)
            .execute(&state.pool)
            .await
            .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal memperbarui status."))?;
    }
    if let Some(reply) = req.admin_reply.as_deref() {
        let trimmed = reply.trim();
        if trimmed.is_empty() {
            return Err(json_error(
                StatusCode::BAD_REQUEST,
                "VALIDATION_ERROR",
                "Balasan admin tidak boleh kosong.",
            ));
        }
        let now = Utc::now().to_rfc3339();
        sqlx::query("UPDATE user_reports SET admin_reply = ?, replied_at = ? WHERE id = ?")
            .bind(trimmed)
            .bind(&now)
            .bind(&id)
            .execute(&state.pool)
            .await
            .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal menyimpan balasan."))?;
    }
    Ok(Json(serde_json::json!({ "success": true })))
}

async fn delete_report(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<ErrorBody>)> {
    require_admin(&state, &headers)?;
    sqlx::query("DELETE FROM user_reports WHERE id = ?")
        .bind(&id)
        .execute(&state.pool)
        .await
        .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal menghapus laporan."))?;
    Ok(Json(serde_json::json!({ "success": true })))
}

async fn admin_list_users(
    State(state): State<AppState>,
    headers: HeaderMap,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<ErrorBody>)> {
    require_admin(&state, &headers)?;
    let rows = sqlx::query(
        "SELECT username, role, created_at, last_login FROM users ORDER BY created_at DESC LIMIT 200",
    )
    .fetch_all(&state.pool)
    .await
    .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal memuat pengguna."))?;

    let users: Vec<serde_json::Value> = rows
        .into_iter()
        .map(|r| {
            serde_json::json!({
                "username": r.get::<String, _>("username"),
                "role": r.get::<String, _>("role"),
                "created_at": r.get::<String, _>("created_at"),
                "last_login": r.get::<Option<String>, _>("last_login"),
            })
        })
        .collect();

    Ok(Json(serde_json::json!({ "success": true, "users": users })))
}

async fn admin_update_user_role(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(username): Path<String>,
    Json(req): Json<UpdateRoleRequest>,
) -> Result<Json<serde_json::Value>, (StatusCode, Json<ErrorBody>)> {
    require_admin(&state, &headers)?;
    if !matches!(req.role.as_str(), "user" | "admin") {
        return Err(json_error(
            StatusCode::BAD_REQUEST,
            "VALIDATION_ERROR",
            "Role harus 'user' atau 'admin'.",
        ));
    }
    sqlx::query("UPDATE users SET role = ? WHERE lower(username) = lower(?)")
        .bind(&req.role)
        .bind(&username)
        .execute(&state.pool)
        .await
        .map_err(|_| json_error(StatusCode::INTERNAL_SERVER_ERROR, "DB_ERROR", "Gagal memperbarui role."))?;
    Ok(Json(serde_json::json!({ "success": true })))
}

async fn compute_sweep(Json(req): Json<SweepRequest>) -> Json<SweepSummary> {
    Json(calculate_sweep_core(
        &req.categories,
        &req.expenses,
        req.allowance,
        &req.from_iso,
        &req.to_iso,
    ))
}

async fn whatsapp_webhook_verify(
    axum::extract::Query(params): axum::extract::Query<std::collections::HashMap<String, String>>,
) -> impl IntoResponse {
    let expected = env::var("WHATSAPP_VERIFY_TOKEN").unwrap_or_default();
    let token = params.get("hub.verify_token").map(|s| s.as_str()).unwrap_or("");
    let challenge = params.get("hub.challenge").cloned().unwrap_or_default();
    if !expected.is_empty() && token == expected {
        (StatusCode::OK, challenge)
    } else {
        (StatusCode::FORBIDDEN, "Invalid verify token".to_string())
    }
}

async fn whatsapp_webhook_receive(Json(payload): Json<serde_json::Value>) -> impl IntoResponse {
    (
        StatusCode::OK,
        Json(serde_json::json!({
            "ok": true,
            "received": payload.get("object").cloned().unwrap_or(serde_json::Value::Null)
        })),
    )
}

fn build_app(state: AppState) -> Router {
    let allowed_origins = [
        "http://localhost:5173".parse().unwrap(),
        "http://127.0.0.1:5173".parse().unwrap(),
        "http://localhost:4173".parse().unwrap(),
        "https://kalkulator-duit.shukohdev.web.id".parse().unwrap(),
        "https://mywallet.shukohdev.web.id".parse().unwrap(),
    ];

    let cors = CorsLayer::new()
        .allow_origin(AllowOrigin::list(allowed_origins))
        .allow_methods([Method::GET, Method::POST, Method::PATCH, Method::DELETE, Method::OPTIONS])
        .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE]);

    Router::new()
        .route("/api/health", get(health_check))
        .route("/api/auth/register", post(register))
        .route("/api/auth/login", post(login))
        .route("/api/auth/me", get(me))
        .route("/api/auth/change-password", post(change_password))
        .route("/api/sync/push", post(push_sync))
        .route("/api/sync/pull", get(pull_sync))
        .route("/api/reports", get(list_reports).post(create_report))
        .route("/api/reports/{id}", patch(update_report).delete(delete_report))
        .route("/api/admin/users", get(admin_list_users))
        .route("/api/admin/users/{username}/role", patch(admin_update_user_role))
        .route("/api/calc/sweep", post(compute_sweep))
        .route("/api/whatsapp/webhook", get(whatsapp_webhook_verify).post(whatsapp_webhook_receive))
        .layer(cors)
        .with_state(state)
}

#[tokio::main]
async fn main() {
    let _ = dotenvy::dotenv();

    let jwt_secret = env::var("JWT_SECRET").expect(
        "JWT_SECRET environment variable must be set (no insecure hardcoded fallback).",
    );
    let database_url =
        env::var("DATABASE_URL").unwrap_or_else(|_| "sqlite://kalkulator_duit.db?mode=rwc".to_string());
    let port: u16 = env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8000);

    let pool = db::init_db(&database_url)
        .await
        .expect("Failed to initialize SQLite database");

    let app = build_app(AppState { pool, jwt_secret });
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    println!("Rust Axum API listening on http://{addr}");
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Failed to bind port");
    axum::serve(listener, app).await.expect("Server error");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn username_and_status_validation() {
        assert!(is_valid_username("Shukoh#Dev"));
        assert!(!is_valid_username("ab"));
        assert!(!is_valid_username("bad!name"));
        assert!(is_valid_status("baru"));
        assert!(is_valid_status("diproses"));
        assert!(is_valid_status("selesai"));
        assert!(!is_valid_status("invalid"));
    }

    #[tokio::test]
    async fn auth_and_password_hash_roundtrip() {
        let hash = auth::hash_password("SuperSecret123!").expect("hash");
        assert!(auth::verify_password("SuperSecret123!", &hash));
        assert!(!auth::verify_password("WrongPassword", &hash));
        let token = auth::create_access_token("test_secret_key_32_bytes_long!!", "alice", "user").expect("jwt");
        let claims = auth::decode_access_token("test_secret_key_32_bytes_long!!", &token).expect("decode");
        assert_eq!(claims.sub, "alice");
        assert_eq!(claims.role, "user");
    }
}
