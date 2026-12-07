use tauri::{AppHandle, State};

use crate::application::vault::{self, CreatedVault};
use crate::domain::{AccountSummary, ProviderKind, VaultStatus, VaultStore};
use crate::error::{AppError, CommandError};
use crate::infrastructure::github;
use crate::infrastructure::tauri_store::TauriVaultStore;
use crate::state::AppState;

use super::Secret;

#[tauri::command]
pub async fn vault_status(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<VaultStatus, CommandError> {
    let _mutation = state.mutation.lock().await;
    let store = TauriVaultStore::open(&app)?;
    let document = store.load()?;
    let unlocked = state.lock_session().is_some();
    Ok(vault::status(document.as_ref(), unlocked))
}

#[tauri::command]
pub async fn vault_setup(
    app: AppHandle,
    state: State<'_, AppState>,
    password: String,
    token: String,
) -> Result<AccountSummary, CommandError> {
    let password = Secret::new(password);
    let token = Secret::new(token);
    vault::validate_password(password.as_str())?;
    if token.as_str().trim().is_empty() {
        return Err(AppError::InvalidRequest.into());
    }
    let _mutation = state.mutation.lock().await;
    let store = TauriVaultStore::open(&app)?;
    if store.load()?.is_some() {
        return Err(AppError::VaultAlreadyInitialized.into());
    }

    let login = github::verify_token(&state.http, token.as_str().trim()).await?;
    let created = tauri::async_runtime::spawn_blocking(move || {
        vault::create_document(password.as_str(), &login, token.as_str())
    })
    .await
    .map_err(|_| AppError::InvalidRequest)??;
    store_session(&store, &state, created)
}

#[tauri::command]
pub async fn vault_unlock(
    app: AppHandle,
    state: State<'_, AppState>,
    password: String,
) -> Result<VaultStatus, CommandError> {
    let password = Secret::new(password);
    let _mutation = state.mutation.lock().await;
    let store = TauriVaultStore::open(&app)?;
    let document = store.load()?.ok_or(AppError::VaultNotInitialized)?;
    let session = tauri::async_runtime::spawn_blocking(move || {
        vault::open_session(&document, password.as_str())
    })
    .await
    .map_err(|_| AppError::InvalidRequest)??;
    *state.lock_session() = Some(session);

    let document = store.load()?.ok_or(AppError::VaultNotInitialized)?;
    Ok(vault::status(Some(&document), true))
}

#[tauri::command]
pub fn vault_lock(state: State<'_, AppState>) -> Result<(), CommandError> {
    *state.lock_session() = None;
    Ok(())
}

#[tauri::command]
pub async fn save_account(
    app: AppHandle,
    state: State<'_, AppState>,
    provider: ProviderKind,
    token: String,
) -> Result<AccountSummary, CommandError> {
    if state.lock_session().is_none() {
        return Err(AppError::VaultLocked.into());
    }
    if provider != ProviderKind::Github {
        return Err(AppError::ProviderNotImplemented.into());
    }

    let token = Secret::new(token);
    if token.as_str().trim().is_empty() {
        return Err(AppError::InvalidRequest.into());
    }
    let login = github::verify_token(&state.http, token.as_str().trim()).await?;
    let _mutation = state.mutation.lock().await;
    let store = TauriVaultStore::open(&app)?;
    let mut document = store.load()?.ok_or(AppError::VaultNotInitialized)?;
    let summary = {
        let session = state.lock_session();
        let session = session.as_ref().ok_or(AppError::VaultLocked)?;
        vault::upsert_account(&mut document, session, provider, &login, token.as_str())?;
        AccountSummary { provider, login }
    };
    store.save(&document)?;
    Ok(summary)
}

#[tauri::command]
pub async fn delete_account(
    app: AppHandle,
    state: State<'_, AppState>,
    provider: ProviderKind,
) -> Result<(), CommandError> {
    if state.lock_session().is_none() {
        return Err(AppError::VaultLocked.into());
    }
    if provider != ProviderKind::Github {
        return Err(AppError::ProviderNotImplemented.into());
    }

    let _mutation = state.mutation.lock().await;
    let store = TauriVaultStore::open(&app)?;
    let mut document = store.load()?.ok_or(AppError::VaultNotInitialized)?;
    if state.lock_session().is_none() {
        return Err(AppError::VaultLocked.into());
    }
    let empty = vault::remove_account(&mut document, provider)?;
    if empty {
        store.clear()?;
        *state.lock_session() = None;
    } else {
        store.save(&document)?;
    }
    Ok(())
}

fn store_session(
    store: &TauriVaultStore,
    state: &AppState,
    created: CreatedVault,
) -> Result<AccountSummary, CommandError> {
    store.save(&created.document)?;
    let summary = created.summary;
    *state.lock_session() = Some(created.session);
    Ok(summary)
}
