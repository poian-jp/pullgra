mod application;
mod commands;
mod domain;
mod error;
mod infrastructure;
mod state;

use commands::pull_requests::{list_authored_pull_requests, list_review_pull_requests};
use commands::vault::{
    delete_account, save_account, vault_lock, vault_setup, vault_status, vault_unlock,
};
use state::AppState;

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .manage(AppState::new())
        .invoke_handler(tauri::generate_handler![
            greet,
            vault_status,
            vault_setup,
            vault_unlock,
            vault_lock,
            save_account,
            delete_account,
            list_authored_pull_requests,
            list_review_pull_requests,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
