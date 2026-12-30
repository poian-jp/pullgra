use tauri::AppHandle;

use crate::domain::{ProviderKind, PullRequest, ReviewTargets};
use crate::error::{AppError, CommandError};
use crate::infrastructure::github;
use crate::infrastructure::tauri_store::TauriStore;

use super::run_blocking;

#[tauri::command]
pub async fn list_authored_pull_requests(
    app: AppHandle,
    provider: ProviderKind,
) -> Result<Vec<PullRequest>, CommandError> {
    ensure_github(&app, provider)?;
    run_blocking(github::list_authored_pull_requests).await
}

#[tauri::command]
pub async fn list_review_pull_requests(
    app: AppHandle,
    provider: ProviderKind,
) -> Result<Vec<PullRequest>, CommandError> {
    ensure_github(&app, provider)?;
    run_blocking(github::list_review_pull_requests).await
}

#[tauri::command]
pub async fn list_review_targets(
    app: AppHandle,
    provider: ProviderKind,
) -> Result<ReviewTargets, CommandError> {
    ensure_github(&app, provider)?;
    run_blocking(github::list_review_targets).await
}

fn ensure_github(app: &AppHandle, provider: ProviderKind) -> Result<(), CommandError> {
    if provider != ProviderKind::Github {
        return Err(AppError::ProviderNotImplemented.into());
    }
    TauriStore::open(app)?.require_gh_consent()?;
    Ok(())
}
