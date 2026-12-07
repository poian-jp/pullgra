use std::sync::{Mutex, MutexGuard};
use std::time::Duration;

use tokio::sync::Mutex as AsyncMutex;

use crate::application::vault::SessionKey;

/// Process memory for the derived vault key.
///
/// The password string is never kept. Dropping [`SessionKey`] zeroizes the key.
pub struct AppState {
    session: Mutex<Option<SessionKey>>,
    pub mutation: AsyncMutex<()>,
    pub http: reqwest::Client,
}

impl AppState {
    pub fn new() -> Self {
        let http = reqwest::Client::builder()
            .user_agent("pullgra")
            .timeout(Duration::from_secs(30))
            .https_only(true)
            .build()
            .expect("failed to build HTTP client");
        Self {
            session: Mutex::new(None),
            mutation: AsyncMutex::new(()),
            http,
        }
    }

    pub fn lock_session(&self) -> MutexGuard<'_, Option<SessionKey>> {
        self.session
            .lock()
            .unwrap_or_else(|error| error.into_inner())
    }
}
