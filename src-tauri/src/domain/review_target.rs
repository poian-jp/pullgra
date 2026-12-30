use serde::Serialize;

/// Review destinations the signed-in user can filter by.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct ReviewTargets {
    pub user: String,
    pub teams: Vec<Team>,
    /// False when membership could not be loaded (for example missing `read:org`).
    pub teams_available: bool,
}

/// A team the viewer belongs to. `slug` is `org/slug`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Team {
    pub slug: String,
    pub name: String,
}
