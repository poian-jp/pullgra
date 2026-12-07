use serde::Serialize;
use thiserror::Error;

/// Stable codes returned to the frontend. Display text is chosen there.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    InvalidPassword,
    PasswordTooShort,
    VaultAlreadyInitialized,
    VaultNotInitialized,
    VaultLocked,
    AccountNotFound,
    GithubUnauthorized,
    GithubRequestFailed,
    ProviderNotImplemented,
    InvalidRequest,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct CommandError {
    pub code: ErrorCode,
}

#[derive(Debug, Error, PartialEq, Eq)]
pub enum AppError {
    #[error("invalid password")]
    InvalidPassword,
    #[error("password too short")]
    PasswordTooShort,
    #[error("vault already initialized")]
    VaultAlreadyInitialized,
    #[error("vault not initialized")]
    VaultNotInitialized,
    #[error("vault locked")]
    VaultLocked,
    #[error("account not found")]
    AccountNotFound,
    #[error("github unauthorized")]
    GithubUnauthorized,
    #[error("github request failed")]
    GithubRequestFailed,
    #[error("provider not implemented")]
    ProviderNotImplemented,
    #[error("invalid request")]
    InvalidRequest,
}

impl AppError {
    pub fn code(self) -> ErrorCode {
        match self {
            Self::InvalidPassword => ErrorCode::InvalidPassword,
            Self::PasswordTooShort => ErrorCode::PasswordTooShort,
            Self::VaultAlreadyInitialized => ErrorCode::VaultAlreadyInitialized,
            Self::VaultNotInitialized => ErrorCode::VaultNotInitialized,
            Self::VaultLocked => ErrorCode::VaultLocked,
            Self::AccountNotFound => ErrorCode::AccountNotFound,
            Self::GithubUnauthorized => ErrorCode::GithubUnauthorized,
            Self::GithubRequestFailed => ErrorCode::GithubRequestFailed,
            Self::ProviderNotImplemented => ErrorCode::ProviderNotImplemented,
            Self::InvalidRequest => ErrorCode::InvalidRequest,
        }
    }
}

impl From<AppError> for CommandError {
    fn from(error: AppError) -> Self {
        Self { code: error.code() }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn command_error_serializes_code_only() {
        let error = CommandError::from(AppError::InvalidPassword);
        let json = serde_json::to_string(&error).unwrap();
        assert_eq!(json, r#"{"code":"invalid_password"}"#);
    }
}
