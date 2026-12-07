use tauri::{AppHandle, State};
use zeroize::Zeroizing;

use crate::application::pull_requests::access_token;
use crate::domain::{ProviderKind, PullRequest, VaultStore};
use crate::error::{AppError, CommandError};
use crate::infrastructure::github;
use crate::infrastructure::tauri_store::TauriVaultStore;
use crate::state::AppState;

#[tauri::command]
pub async fn list_authored_pull_requests(
    app: AppHandle,
    state: State<'_, AppState>,
    provider: ProviderKind,
) -> Result<Vec<PullRequest>, CommandError> {
    let token = load_token(&app, &state, provider).await?;
    github::list_authored_pull_requests(&state.http, &token)
        .await
        .map_err(CommandError::from)
}

#[tauri::command]
pub async fn list_review_pull_requests(
    app: AppHandle,
    state: State<'_, AppState>,
    provider: ProviderKind,
) -> Result<Vec<PullRequest>, CommandError> {
    let token = load_token(&app, &state, provider).await?;
    github::list_review_pull_requests(&state.http, &token)
        .await
        .map_err(CommandError::from)
}

async fn load_token(
    app: &AppHandle,
    state: &AppState,
    provider: ProviderKind,
) -> Result<Zeroizing<String>, CommandError> {
    let _mutation = state.mutation.lock().await;
    let store = TauriVaultStore::open(app)?;
    let document = store.load()?.ok_or(AppError::VaultNotInitialized)?;
    let session = state.lock_session();
    access_token(&document, session.as_ref(), provider).map_err(CommandError::from)
}
