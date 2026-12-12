use serde::Serialize;
use thiserror::Error;

/// Stable codes returned to the frontend. Display text is chosen there.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ErrorCode {
    GhNotInstalled,
    GhNotLoggedIn,
    GhConsentRequired,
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
    #[error("gh is not installed")]
    GhNotInstalled,
    #[error("gh is not logged in")]
    GhNotLoggedIn,
    #[error("gh consent is required")]
    GhConsentRequired,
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
            Self::GhNotInstalled => ErrorCode::GhNotInstalled,
            Self::GhNotLoggedIn => ErrorCode::GhNotLoggedIn,
            Self::GhConsentRequired => ErrorCode::GhConsentRequired,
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
        let error = CommandError::from(AppError::GhNotInstalled);
        let json = serde_json::to_string(&error).unwrap();
        assert_eq!(json, r#"{"code":"gh_not_installed"}"#);
    }
}
