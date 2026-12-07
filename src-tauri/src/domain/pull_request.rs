use serde::Serialize;

/// Provider-neutral pull request used by both the chain view and the review tab.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct PullRequest {
    pub repository: String,
    pub number: u64,
    pub title: String,
    pub url: String,
    pub is_draft: bool,
    pub author: String,
    pub head_ref_name: String,
    pub base_ref_name: String,
    pub approvers: Vec<String>,
    pub commenters: Vec<String>,
    pub changes_requested: Vec<String>,
    pub waiting_reviewers: Vec<String>,
    pub requested_users: Vec<String>,
    pub requested_teams: Vec<String>,
}
