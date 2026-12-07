use zeroize::{Zeroize, Zeroizing};

use crate::domain::{AccountRecord, AccountSummary, ProviderKind, VaultDocument, VaultStatus};
use crate::error::AppError;
use crate::infrastructure::crypto::{self, VERIFIER_PLAINTEXT};

const MIN_PASSWORD_CHARS: usize = 8;

/// Derived key held only in memory. The password used to create it is not retained.
pub struct SessionKey {
    key: Zeroizing<[u8; 32]>,
}

impl std::fmt::Debug for SessionKey {
    fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        formatter.write_str("SessionKey([redacted])")
    }
}

#[derive(Debug)]
pub struct CreatedVault {
    pub document: VaultDocument,
    pub session: SessionKey,
    pub summary: AccountSummary,
}

struct Wipe(String);

impl Drop for Wipe {
    fn drop(&mut self) {
        self.0.zeroize();
    }
}

impl Wipe {
    fn new(value: String) -> Self {
        Self(value)
    }
}

pub fn validate_password(password: &str) -> Result<(), AppError> {
    if password.chars().count() < MIN_PASSWORD_CHARS {
        return Err(AppError::PasswordTooShort);
    }
    Ok(())
}

pub fn normalize_token(token: &str) -> Result<String, AppError> {
    let token = token.trim();
    if token.is_empty() {
        return Err(AppError::InvalidRequest);
    }
    Ok(token.to_string())
}

pub fn create_document(password: &str, login: &str, token: &str) -> Result<CreatedVault, AppError> {
    let kdf = crypto::new_kdf_params().map_err(|_| AppError::InvalidRequest)?;
    seal(password, login, token, kdf)
}

pub(crate) fn seal(
    password: &str,
    login: &str,
    token: &str,
    kdf: crate::domain::KdfParams,
) -> Result<CreatedVault, AppError> {
    validate_password(password)?;
    let token = Wipe::new(normalize_token(token)?);
    let key = crypto::derive_key(password, &kdf).map_err(|_| AppError::InvalidRequest)?;
    let verifier =
        crypto::encrypt(&key, VERIFIER_PLAINTEXT).map_err(|_| AppError::InvalidRequest)?;
    let secret = crypto::encrypt(&key, token.0.as_bytes()).map_err(|_| AppError::InvalidRequest)?;
    let summary = AccountSummary {
        provider: ProviderKind::Github,
        login: login.to_string(),
    };
    let document = VaultDocument {
        version: 1,
        kdf,
        verifier,
        accounts: vec![AccountRecord {
            provider: ProviderKind::Github,
            login: login.to_string(),
            endpoint: None,
            nonce_b64: secret.nonce_b64,
            ciphertext_b64: secret.ciphertext_b64,
        }],
    };
    Ok(CreatedVault {
        document,
        session: SessionKey { key },
        summary,
    })
}

pub fn open_session(document: &VaultDocument, password: &str) -> Result<SessionKey, AppError> {
    if document.version != 1 {
        return Err(AppError::InvalidRequest);
    }
    let key = crypto::derive_key(password, &document.kdf).map_err(|_| AppError::InvalidRequest)?;
    let plain = crypto::decrypt(&key, &document.verifier).map_err(|_| AppError::InvalidPassword)?;
    if plain.as_slice() != VERIFIER_PLAINTEXT {
        return Err(AppError::InvalidPassword);
    }
    Ok(SessionKey { key })
}

pub fn decrypt_token(
    document: &VaultDocument,
    session: &SessionKey,
    provider: ProviderKind,
) -> Result<Zeroizing<String>, AppError> {
    let account = document
        .accounts
        .iter()
        .find(|account| account.provider == provider)
        .ok_or(AppError::AccountNotFound)?;
    let plain = crypto::decrypt(&session.key, &account.cipher_blob())
        .map_err(|_| AppError::InvalidRequest)?;
    let token = std::str::from_utf8(&plain)
        .map_err(|_| AppError::InvalidRequest)?
        .to_string();
    Ok(Zeroizing::new(token))
}

pub fn upsert_account(
    document: &mut VaultDocument,
    session: &SessionKey,
    provider: ProviderKind,
    login: &str,
    token: &str,
) -> Result<(), AppError> {
    let token = Wipe::new(normalize_token(token)?);
    let secret =
        crypto::encrypt(&session.key, token.0.as_bytes()).map_err(|_| AppError::InvalidRequest)?;
    let record = AccountRecord {
        provider,
        login: login.to_string(),
        endpoint: None,
        nonce_b64: secret.nonce_b64,
        ciphertext_b64: secret.ciphertext_b64,
    };
    if let Some(existing) = document
        .accounts
        .iter_mut()
        .find(|account| account.provider == provider)
    {
        *existing = record;
    } else {
        document.accounts.push(record);
    }
    Ok(())
}

/// Removes one provider account. `Ok(true)` means no accounts remain, so the vault can be deleted.
pub fn remove_account(
    document: &mut VaultDocument,
    provider: ProviderKind,
) -> Result<bool, AppError> {
    let before = document.accounts.len();
    document
        .accounts
        .retain(|account| account.provider != provider);
    if document.accounts.len() == before {
        return Err(AppError::AccountNotFound);
    }
    Ok(document.accounts.is_empty())
}

pub fn status(document: Option<&VaultDocument>, unlocked: bool) -> VaultStatus {
    let Some(document) = document else {
        return VaultStatus {
            initialized: false,
            unlocked: false,
            accounts: Vec::new(),
        };
    };
    VaultStatus {
        initialized: true,
        unlocked,
        accounts: document
            .accounts
            .iter()
            .map(|account| AccountSummary {
                provider: account.provider,
                login: account.login.clone(),
            })
            .collect(),
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Mutex;

    use super::*;
    use crate::domain::VaultStore;
    use crate::infrastructure::crypto::fast_kdf_params;

    #[derive(Default)]
    struct MemoryVaultStore {
        inner: Mutex<Option<VaultDocument>>,
    }

    impl VaultStore for MemoryVaultStore {
        fn load(&self) -> Result<Option<VaultDocument>, AppError> {
            Ok(self.inner.lock().expect("store lock").clone())
        }

        fn save(&self, document: &VaultDocument) -> Result<(), AppError> {
            *self.inner.lock().expect("store lock") = Some(document.clone());
            Ok(())
        }

        fn clear(&self) -> Result<(), AppError> {
            *self.inner.lock().expect("store lock") = None;
            Ok(())
        }
    }

    fn sealed(token: &str) -> CreatedVault {
        seal("password123", "octocat", token, fast_kdf_params().unwrap()).unwrap()
    }

    #[test]
    fn short_password_is_rejected() {
        let error = seal("short", "octocat", "ghp_token", fast_kdf_params().unwrap()).unwrap_err();
        assert_eq!(error, AppError::PasswordTooShort);
    }

    #[test]
    fn empty_token_is_rejected() {
        let error = seal("password123", "octocat", "   ", fast_kdf_params().unwrap()).unwrap_err();
        assert_eq!(error, AppError::InvalidRequest);
    }

    #[test]
    fn wrong_password_and_tampered_verifier_fail() {
        let created = sealed("ghp_super_secret_token_value");
        let session = open_session(&created.document, "password123").unwrap();
        let token = decrypt_token(&created.document, &session, ProviderKind::Github).unwrap();
        assert_eq!(&*token, "ghp_super_secret_token_value");

        let error = open_session(&created.document, "wrong-password").unwrap_err();
        assert_eq!(error, AppError::InvalidPassword);

        let mut tampered = created.document.clone();
        tampered.verifier.ciphertext_b64.push('A');
        let error = open_session(&tampered, "password123").unwrap_err();
        assert_eq!(error, AppError::InvalidPassword);
    }

    #[test]
    fn saved_document_does_not_contain_the_token() {
        let store = MemoryVaultStore::default();
        let created = sealed("ghp_super_secret_token_value");
        store.save(&created.document).unwrap();
        let loaded = store.load().unwrap().unwrap();
        let raw = serde_json::to_string(&loaded).unwrap();
        assert!(!raw.contains("ghp_super_secret_token_value"));

        let view = status(Some(&loaded), true);
        let view_json = serde_json::to_string(&view).unwrap();
        assert!(!view_json.contains("ghp_super_secret_token_value"));
        assert_eq!(view.accounts[0].login, "octocat");
        assert!(!status(None, true).initialized);
        assert!(!status(Some(&loaded), false).unlocked);
    }

    #[test]
    fn upsert_replaces_the_token_for_the_same_provider() {
        let mut created = sealed("ghp_old_token_value");
        upsert_account(
            &mut created.document,
            &created.session,
            ProviderKind::Github,
            "newcat",
            "ghp_new_token_value",
        )
        .unwrap();
        let token =
            decrypt_token(&created.document, &created.session, ProviderKind::Github).unwrap();
        assert_eq!(&*token, "ghp_new_token_value");
        assert_eq!(created.document.accounts[0].login, "newcat");
        assert_eq!(created.document.accounts.len(), 1);
    }

    #[test]
    fn removing_the_only_account_clears_the_vault() {
        let store = MemoryVaultStore::default();
        let mut created = sealed("ghp_super_secret_token_value");
        store.save(&created.document).unwrap();
        let empty = remove_account(&mut created.document, ProviderKind::Github).unwrap();
        assert!(empty);
        store.clear().unwrap();
        assert!(store.load().unwrap().is_none());
        assert_eq!(
            remove_account(&mut created.document, ProviderKind::Github).unwrap_err(),
            AppError::AccountNotFound
        );
    }
}
