pub mod github_cli;
pub mod pull_requests;

use crate::error::{AppError, CommandError};

pub(crate) async fn run_blocking<T, F>(function: F) -> Result<T, CommandError>
where
    T: Send + 'static,
    F: FnOnce() -> Result<T, AppError> + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(function)
        .await
        .map_err(|_| AppError::GithubRequestFailed)?
        .map_err(CommandError::from)
}
