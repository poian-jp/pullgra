pub mod pull_requests;
pub mod vault;

use zeroize::Zeroize;

/// Owns a secret string and zeroizes it on drop.
pub struct Secret(String);

impl Secret {
    pub fn new(value: String) -> Self {
        Self(value)
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl Drop for Secret {
    fn drop(&mut self) {
        self.0.zeroize();
    }
}
