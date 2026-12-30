use std::collections::HashSet;
use std::io::Write;
use std::process::{Command, Stdio};

use serde::Deserialize;
use serde_json::{Value, json};

use crate::domain::{PullRequest, ReviewTargets, Team};
use crate::error::AppError;

const AUTHORED_SEARCH: &str = "is:open is:pr author:@me";
const REVIEW_REQUESTED_SEARCH: &str = "is:open is:pr review-requested:@me";
const MAX_PAGES: usize = 50;

const VIEWER_QUERY: &str = "query { viewer { login } }";

const TEAMS_QUERY: &str = r#"
query($logins: [String!]!) {
  viewer {
    organizations(first: 100) {
      nodes {
        teams(first: 100, userLogins: $logins) {
          nodes {
            combinedSlug
            name
          }
        }
      }
    }
  }
}
"#;

const SEARCH_QUERY: &str = r#"
query($searchQuery: String!, $cursor: String) {
  search(query: $searchQuery, type: ISSUE, first: 100, after: $cursor) {
    pageInfo { hasNextPage endCursor }
    nodes {
      ... on PullRequest {
        number
        title
        url
        isDraft
        headRefName
        baseRefName
        author { login }
        repository { nameWithOwner }
        latestReviews(first: 50) {
          nodes { author { login } state }
        }
        reviewRequests(first: 50) {
          nodes {
            requestedReviewer {
              __typename
              ... on User { login }
              ... on Team { slug combinedSlug }
            }
          }
        }
      }
    }
  }
}
"#;

pub fn viewer_login() -> Result<String, AppError> {
    let data = graphql(VIEWER_QUERY, json!({}))?;
    data.get("viewer")
        .and_then(|viewer| viewer.get("login"))
        .and_then(|login| login.as_str())
        .filter(|login| !login.is_empty())
        .map(str::to_string)
        .ok_or(AppError::GithubRequestFailed)
}

pub fn list_authored_pull_requests() -> Result<Vec<PullRequest>, AppError> {
    search_all(AUTHORED_SEARCH)
}

pub fn list_review_pull_requests() -> Result<Vec<PullRequest>, AppError> {
    search_all(REVIEW_REQUESTED_SEARCH)
}

/// Loads the viewer login and belonging teams. Team fetch failure still returns
/// the user so personal review requests can be filtered.
pub fn list_review_targets() -> Result<ReviewTargets, AppError> {
    let user = viewer_login()?;
    match fetch_viewer_teams(&user) {
        Ok(teams) => Ok(ReviewTargets {
            user,
            teams,
            teams_available: true,
        }),
        Err(_) => Ok(ReviewTargets {
            user,
            teams: Vec::new(),
            teams_available: false,
        }),
    }
}

fn fetch_viewer_teams(login: &str) -> Result<Vec<Team>, AppError> {
    let data = graphql(TEAMS_QUERY, json!({ "logins": [login] }))?;
    parse_teams_data(&data)
}

fn search_all(query: &str) -> Result<Vec<PullRequest>, AppError> {
    let mut cursor: Option<String> = None;
    let mut seen_cursors = HashSet::new();
    let mut pull_requests = Vec::new();

    for _ in 0..MAX_PAGES {
        let data = graphql(
            SEARCH_QUERY,
            json!({
                "searchQuery": query,
                "cursor": cursor,
            }),
        )?;
        let page = parse_search_data(&data)?;
        pull_requests.extend(page.pull_requests);
        if !page.has_next_page {
            return Ok(pull_requests);
        }
        let next = page
            .end_cursor
            .filter(|cursor| !cursor.is_empty())
            .ok_or(AppError::GithubRequestFailed)?;
        if !seen_cursors.insert(next.clone()) {
            return Err(AppError::GithubRequestFailed);
        }
        cursor = Some(next);
    }

    Err(AppError::GithubRequestFailed)
}

fn graphql(query: &str, variables: Value) -> Result<Value, AppError> {
    let payload = serde_json::to_vec(&json!({
        "query": query,
        "variables": variables,
    }))
    .map_err(|_| AppError::GithubRequestFailed)?;

    let mut child = Command::new("gh")
        .args(["api", "graphql", "--input", "-"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|error| spawn_error(&error))?;

    if let Some(mut stdin) = child.stdin.take() {
        let _ = stdin.write_all(&payload);
    }

    let output = child
        .wait_with_output()
        .map_err(|_| AppError::GithubRequestFailed)?;
    interpret_gh_output(output.status.success(), &output.stdout, &output.stderr)
}

fn spawn_error(error: &std::io::Error) -> AppError {
    if error.kind() == std::io::ErrorKind::NotFound {
        AppError::GhNotInstalled
    } else {
        AppError::GithubRequestFailed
    }
}

fn interpret_gh_output(success: bool, stdout: &[u8], stderr: &[u8]) -> Result<Value, AppError> {
    let stderr_text = String::from_utf8_lossy(stderr);
    if let Ok(body) = serde_json::from_slice::<Value>(stdout) {
        if unauthenticated(&body) {
            return Err(AppError::GhNotLoggedIn);
        }
        if body
            .get("errors")
            .and_then(Value::as_array)
            .is_some_and(|errors| !errors.is_empty())
        {
            return Err(AppError::GithubRequestFailed);
        }
        if success {
            return body
                .get("data")
                .filter(|data| !data.is_null())
                .cloned()
                .ok_or(AppError::GithubRequestFailed);
        }
    }
    if !success && not_logged_in(&stderr_text) {
        return Err(AppError::GhNotLoggedIn);
    }
    Err(AppError::GithubRequestFailed)
}

fn not_logged_in(stderr: &str) -> bool {
    let text = stderr.to_ascii_lowercase();
    text.contains("gh auth login")
        || text.contains("not logged")
        || text.contains("no oauth token")
        || text.contains("missing required token")
}

fn unauthenticated(body: &Value) -> bool {
    body.get("errors")
        .and_then(Value::as_array)
        .is_some_and(|errors| {
            errors
                .iter()
                .any(|error| error.get("type").and_then(Value::as_str) == Some("UNAUTHENTICATED"))
        })
}

struct SearchPage {
    pull_requests: Vec<PullRequest>,
    has_next_page: bool,
    end_cursor: Option<String>,
}

fn parse_search_data(data: &Value) -> Result<SearchPage, AppError> {
    let parsed: SearchData =
        serde_json::from_value(data.clone()).map_err(|_| AppError::GithubRequestFailed)?;
    let pull_requests = parsed
        .search
        .nodes
        .into_iter()
        .flatten()
        .filter_map(map_pull_request)
        .collect();
    Ok(SearchPage {
        pull_requests,
        has_next_page: parsed.search.page_info.has_next_page,
        end_cursor: parsed.search.page_info.end_cursor,
    })
}

fn parse_teams_data(data: &Value) -> Result<Vec<Team>, AppError> {
    let parsed: TeamsData =
        serde_json::from_value(data.clone()).map_err(|_| AppError::GithubRequestFailed)?;
    let mut teams = Vec::new();
    for organization in parsed.viewer.organizations.nodes.into_iter().flatten() {
        for team in organization.teams.nodes.into_iter().flatten() {
            let Some(slug) = nonempty(team.combined_slug) else {
                continue;
            };
            teams.push(Team {
                slug,
                name: team.name.unwrap_or_default(),
            });
        }
    }
    Ok(teams)
}

#[derive(Debug, Deserialize)]
struct TeamsData {
    viewer: TeamsViewer,
}

#[derive(Debug, Deserialize)]
struct TeamsViewer {
    #[serde(default)]
    organizations: Connection<TeamsOrganization>,
}

#[derive(Debug, Deserialize)]
struct TeamsOrganization {
    #[serde(default)]
    teams: Connection<TeamNode>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct TeamNode {
    #[serde(default)]
    combined_slug: Option<String>,
    #[serde(default)]
    name: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SearchData {
    search: SearchConnection,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SearchConnection {
    page_info: PageInfo,
    #[serde(default)]
    nodes: Vec<Option<PrNode>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PageInfo {
    has_next_page: bool,
    end_cursor: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PrNode {
    #[serde(default)]
    number: Option<u64>,
    #[serde(default)]
    title: Option<String>,
    #[serde(default)]
    url: Option<String>,
    #[serde(default)]
    is_draft: Option<bool>,
    #[serde(default)]
    head_ref_name: Option<String>,
    #[serde(default)]
    base_ref_name: Option<String>,
    #[serde(default)]
    author: Option<Actor>,
    #[serde(default)]
    repository: Option<RepositoryNode>,
    #[serde(default)]
    latest_reviews: Connection<ReviewNode>,
    #[serde(default)]
    review_requests: Connection<ReviewRequestNode>,
}

#[derive(Debug, Deserialize)]
struct Connection<T> {
    nodes: Vec<Option<T>>,
}

impl<T> Default for Connection<T> {
    fn default() -> Self {
        Self { nodes: Vec::new() }
    }
}

#[derive(Debug, Deserialize)]
struct Actor {
    #[serde(default)]
    login: Option<String>,
}

#[derive(Debug, Deserialize)]
struct RepositoryNode {
    #[serde(rename = "nameWithOwner", default)]
    name_with_owner: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ReviewNode {
    #[serde(default)]
    author: Option<Actor>,
    #[serde(default)]
    state: Option<ReviewState>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
enum ReviewState {
    Approved,
    ChangesRequested,
    Commented,
    Dismissed,
    Pending,
    #[serde(other)]
    Other,
}

#[derive(Debug, Deserialize)]
struct ReviewRequestNode {
    #[serde(rename = "requestedReviewer", default)]
    requested_reviewer: Option<RequestedReviewer>,
}

#[derive(Debug, Deserialize)]
struct RequestedReviewer {
    #[serde(rename = "__typename")]
    type_name: String,
    #[serde(default)]
    login: Option<String>,
    #[serde(default)]
    slug: Option<String>,
    #[serde(rename = "combinedSlug", default)]
    combined_slug: Option<String>,
}

fn map_pull_request(node: PrNode) -> Option<PullRequest> {
    let repository = node
        .repository
        .and_then(|repository| repository.name_with_owner)?;
    if repository.is_empty() {
        return None;
    }
    let mut pull_request = PullRequest {
        repository,
        number: node.number?,
        title: node.title?,
        url: node.url?,
        is_draft: node.is_draft.unwrap_or(false),
        author: login_of(node.author).unwrap_or_default(),
        head_ref_name: node.head_ref_name?,
        base_ref_name: node.base_ref_name?,
        approvers: Vec::new(),
        commenters: Vec::new(),
        changes_requested: Vec::new(),
        waiting_reviewers: Vec::new(),
        requested_users: Vec::new(),
        requested_teams: Vec::new(),
    };

    for review in node.latest_reviews.nodes.into_iter().flatten() {
        let Some(login) = login_of(review.author) else {
            continue;
        };
        match review.state {
            Some(ReviewState::Approved) => pull_request.approvers.push(login),
            Some(ReviewState::Commented) => pull_request.commenters.push(login),
            Some(ReviewState::ChangesRequested) => pull_request.changes_requested.push(login),
            _ => {}
        }
    }

    for request in node.review_requests.nodes.into_iter().flatten() {
        let Some(reviewer) = request.requested_reviewer else {
            continue;
        };
        match reviewer.type_name.as_str() {
            "User" => {
                if let Some(login) = nonempty(reviewer.login) {
                    pull_request.waiting_reviewers.push(login.clone());
                    pull_request.requested_users.push(login);
                }
            }
            "Team" => {
                if let Some(slug) = nonempty(reviewer.slug) {
                    pull_request.waiting_reviewers.push(slug);
                }
                if let Some(combined) = nonempty(reviewer.combined_slug) {
                    pull_request.requested_teams.push(combined);
                }
            }
            _ => {}
        }
    }

    Some(pull_request)
}

fn login_of(actor: Option<Actor>) -> Option<String> {
    actor.and_then(|actor| nonempty(actor.login))
}

fn nonempty(value: Option<String>) -> Option<String> {
    value.filter(|value| !value.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn review_search_matches_pending_requests_only() {
        assert_eq!(REVIEW_REQUESTED_SEARCH, "is:open is:pr review-requested:@me");
    }

    #[test]
    fn parse_maps_review_states_and_skips_incomplete_nodes() {
        let data = serde_json::json!({
            "search": {
                "pageInfo": { "hasNextPage": false, "endCursor": null },
                "nodes": [
                    {
                        "number": 7,
                        "title": "Add graph",
                        "url": "https://github.com/team/repo/pull/7",
                        "isDraft": true,
                        "headRefName": "feature",
                        "baseRefName": "main",
                        "author": { "login": "octocat" },
                        "repository": { "nameWithOwner": "team/repo" },
                        "latestReviews": {
                            "nodes": [
                                { "author": { "login": "alice" }, "state": "APPROVED" },
                                { "author": { "login": "bob" }, "state": "COMMENTED" },
                                { "author": { "login": "carol" }, "state": "CHANGES_REQUESTED" },
                                { "author": { "login": "dave" }, "state": "DISMISSED" },
                                { "author": { "login": "" }, "state": "APPROVED" },
                                { "author": null, "state": "COMMENTED" }
                            ]
                        },
                        "reviewRequests": {
                            "nodes": [
                                { "requestedReviewer": { "__typename": "User", "login": "erin" } },
                                { "requestedReviewer": { "__typename": "Team", "slug": "eng", "combinedSlug": "team/eng" } }
                            ]
                        }
                    },
                    {},
                    null
                ]
            }
        });

        let page = parse_search_data(&data).unwrap();
        assert_eq!(page.pull_requests.len(), 1);
        let pull_request = &page.pull_requests[0];
        assert!(pull_request.is_draft);
        assert_eq!(pull_request.head_ref_name, "feature");
        assert_eq!(pull_request.base_ref_name, "main");
        assert_eq!(pull_request.approvers, vec!["alice"]);
        assert_eq!(pull_request.commenters, vec!["bob"]);
        assert_eq!(pull_request.changes_requested, vec!["carol"]);
        assert_eq!(pull_request.waiting_reviewers, vec!["erin", "eng"]);
        assert_eq!(pull_request.requested_users, vec!["erin"]);
        assert_eq!(pull_request.requested_teams, vec!["team/eng"]);
    }

    #[test]
    fn parse_teams_keeps_combined_slugs_and_skips_empty_nodes() {
        let data = serde_json::json!({
            "viewer": {
                "organizations": {
                    "nodes": [
                        {
                            "teams": {
                                "nodes": [
                                    { "combinedSlug": "acme/eng", "name": "Engineering" },
                                    { "combinedSlug": "", "name": "Empty" },
                                    { "combinedSlug": null, "name": "Missing" },
                                    null
                                ]
                            }
                        },
                        null,
                        {
                            "teams": {
                                "nodes": [
                                    { "combinedSlug": "acme/design", "name": "Design" }
                                ]
                            }
                        }
                    ]
                }
            }
        });

        let teams = parse_teams_data(&data).unwrap();
        assert_eq!(
            teams,
            vec![
                Team {
                    slug: "acme/eng".to_string(),
                    name: "Engineering".to_string(),
                },
                Team {
                    slug: "acme/design".to_string(),
                    name: "Design".to_string(),
                },
            ]
        );
    }

    #[test]
    fn missing_gh_is_not_installed() {
        let error = std::io::Error::new(std::io::ErrorKind::NotFound, "gh");
        assert_eq!(spawn_error(&error), AppError::GhNotInstalled);
    }

    #[test]
    fn not_logged_in_stderr_is_classified() {
        let stderr = b"You are not logged into any GitHub hosts. To log in, run: gh auth login";
        let error = interpret_gh_output(false, b"", stderr).unwrap_err();
        assert_eq!(error, AppError::GhNotLoggedIn);
    }

    #[test]
    fn unauthenticated_graphql_error_is_not_logged_in() {
        let stdout = br#"{"errors":[{"type":"UNAUTHENTICATED","message":"requires auth"}]}"#;
        let error = interpret_gh_output(false, stdout, b"").unwrap_err();
        assert_eq!(error, AppError::GhNotLoggedIn);
    }

    #[test]
    fn successful_data_is_returned() {
        let stdout = br#"{"data":{"viewer":{"login":"octocat"}}}"#;
        let data = interpret_gh_output(true, stdout, b"").unwrap();
        assert_eq!(data["viewer"]["login"], "octocat");
    }
}
