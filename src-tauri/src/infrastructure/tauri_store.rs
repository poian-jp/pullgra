use tauri::AppHandle;
use tauri_plugin_store::StoreExt;

use crate::error::AppError;

pub struct TauriStore {
    store: std::sync::Arc<tauri_plugin_store::Store<tauri::Wry>>,
}

impl TauriStore {
    pub fn open(app: &AppHandle) -> Result<Self, AppError> {
        let store = app
            .store("vault.json")
            .map_err(|_| AppError::InvalidRequest)?;
        Ok(Self { store })
    }

    pub fn has_gh_consent(&self) -> bool {
        self.store
            .get("gh_consent")
            .and_then(|value| value.as_bool())
            .unwrap_or(false)
    }

    /// Records consent and drops any previously stored token ciphertext.
    pub fn accept_gh_consent(&self) -> Result<(), AppError> {
        self.store.delete("vault");
        self.store.set("gh_consent", true);
        self.store.save().map_err(|_| AppError::InvalidRequest)
    }

    pub fn require_gh_consent(&self) -> Result<(), AppError> {
        if self.has_gh_consent() {
            Ok(())
        } else {
            Err(AppError::GhConsentRequired)
        }
    }
}
