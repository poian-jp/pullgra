use tauri::AppHandle;
use tauri_plugin_store::StoreExt;

use crate::domain::{VaultDocument, VaultStore};
use crate::error::AppError;

pub struct TauriVaultStore {
    store: std::sync::Arc<tauri_plugin_store::Store<tauri::Wry>>,
}

impl TauriVaultStore {
    pub fn open(app: &AppHandle) -> Result<Self, AppError> {
        let store = app
            .store("vault.json")
            .map_err(|_| AppError::InvalidRequest)?;
        Ok(Self { store })
    }
}

impl VaultStore for TauriVaultStore {
    fn load(&self) -> Result<Option<VaultDocument>, AppError> {
        let Some(value) = self.store.get("vault") else {
            return Ok(None);
        };
        if value.is_null() {
            return Ok(None);
        }
        serde_json::from_value(value).map_err(|_| AppError::InvalidRequest)
    }

    fn save(&self, document: &VaultDocument) -> Result<(), AppError> {
        let value = serde_json::to_value(document).map_err(|_| AppError::InvalidRequest)?;
        self.store.set("vault", value);
        self.store.save().map_err(|_| AppError::InvalidRequest)
    }

    fn clear(&self) -> Result<(), AppError> {
        self.store.delete("vault");
        self.store.save().map_err(|_| AppError::InvalidRequest)
    }
}
