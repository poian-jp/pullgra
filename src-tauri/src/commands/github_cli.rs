use tauri::AppHandle;

use crate::error::CommandError;
use crate::infrastructure::github;
use crate::infrastructure::tauri_store::TauriStore;

use super::run_blocking;

#[tauri::command]
pub fn gh_consent_status(app: AppHandle) -> Result<bool, CommandError> {
    Ok(TauriStore::open(&app)?.has_gh_consent())
}

#[tauri::command]
pub fn accept_gh_consent(app: AppHandle) -> Result<(), CommandError> {
    TauriStore::open(&app)?.accept_gh_consent()?;
    Ok(())
}

#[tauri::command]
pub async fn github_login(app: AppHandle) -> Result<String, CommandError> {
    TauriStore::open(&app)?.require_gh_consent()?;
    run_blocking(github::viewer_login).await
}
