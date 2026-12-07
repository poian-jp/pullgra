use serde::{Deserialize, Serialize};

use crate::error::AppError;

use super::{AccountSummary, ProviderKind};

/// Persisted vault. The token is ciphertext; `login` is plaintext because it is not secret.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct VaultDocument {
    pub version: u32,
    pub kdf: KdfParams,
    /// Ciphertext of a fixed string. Decrypting it is how a password is checked.
    pub verifier: CipherBlob,
    pub accounts: Vec<AccountRecord>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct KdfParams {
    pub algorithm: String,
    pub salt_b64: String,
    pub m_cost_kib: u32,
    pub t_cost: u32,
    pub p_cost: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CipherBlob {
    pub nonce_b64: String,
    pub ciphertext_b64: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AccountRecord {
    pub provider: ProviderKind,
    pub login: String,
    /// Reserved for a self-hosted GitLab base URL. `None` for GitHub.
    pub endpoint: Option<String>,
    pub nonce_b64: String,
    pub ciphertext_b64: String,
}

impl AccountRecord {
    pub fn cipher_blob(&self) -> CipherBlob {
        CipherBlob {
            nonce_b64: self.nonce_b64.clone(),
            ciphertext_b64: self.ciphertext_b64.clone(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct VaultStatus {
    pub initialized: bool,
    pub unlocked: bool,
    pub accounts: Vec<AccountSummary>,
}

pub trait VaultStore {
    fn load(&self) -> Result<Option<VaultDocument>, AppError>;
    fn save(&self, document: &VaultDocument) -> Result<(), AppError>;
    fn clear(&self) -> Result<(), AppError>;
}
