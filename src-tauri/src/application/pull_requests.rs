use zeroize::Zeroizing;

use crate::domain::{ProviderKind, VaultDocument};
use crate::error::AppError;

use super::vault::{self, SessionKey};

pub fn access_token(
    document: &VaultDocument,
    session: Option<&SessionKey>,
    provider: ProviderKind,
) -> Result<Zeroizing<String>, AppError> {
    match provider {
        ProviderKind::Gitlab => return Err(AppError::ProviderNotImplemented),
        ProviderKind::Github => {}
    }
    let session = session.ok_or(AppError::VaultLocked)?;
    vault::decrypt_token(document, session, provider)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::vault::seal;
    use crate::infrastructure::crypto::fast_kdf_params;

    #[test]
    fn locked_session_and_unimplemented_provider() {
        let created = seal(
            "password123",
            "octocat",
            "ghp_token",
            fast_kdf_params().unwrap(),
        )
        .unwrap();
        assert_eq!(
            access_token(&created.document, None, ProviderKind::Github).unwrap_err(),
            AppError::VaultLocked
        );
        assert_eq!(
            access_token(
                &created.document,
                Some(&created.session),
                ProviderKind::Gitlab
            )
            .unwrap_err(),
            AppError::ProviderNotImplemented
        );
    }
}
