mod commands;
mod domain;
mod error;
mod infrastructure;

use commands::github_cli::{accept_gh_consent, gh_consent_status, github_login};
use commands::pull_requests::{
    list_authored_pull_requests, list_review_pull_requests, list_review_targets,
};

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            greet,
            gh_consent_status,
            accept_gh_consent,
            github_login,
            list_authored_pull_requests,
            list_review_pull_requests,
            list_review_targets,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
