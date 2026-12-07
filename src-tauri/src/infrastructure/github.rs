use std::collections::HashSet;

use reqwest::StatusCode;
use serde::Deserialize;
use serde_json::{Value, json};

use crate::domain::PullRequest;
use crate::error::AppError;

const GITHUB_GRAPHQL: &str = "https://api.github.com/graphql";
const AUTHORED_SEARCH: &str = "is:open is:pr author:@me";
/// `reviewed-by` does not include a pending review request, so the review list is the union of both searches.
const REVIEW_REQUESTED_SEARCH: &str = "is:open is:pr review-requested:@me";
const REVIEWED_BY_SEARCH: &str = "is:open is:pr reviewed-by:@me";
const MAX_PAGES: usize = 50;

const VIEWER_QUERY: &str = "query { viewer { login } }";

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

pub async fn verify_token(http: &reqwest::Client, token: &str) -> Result<String, AppError> {
    let data = graphql(http, token, VIEWER_QUERY, json!({})).await?;
    data.get("viewer")
        .and_then(|viewer| viewer.get("login"))
        .and_then(|login| login.as_str())
        .filter(|login| !login.is_empty())
        .map(str::to_string)
        .ok_or(AppError::GithubRequestFailed)
}

pub async fn list_authored_pull_requests(
    http: &reqwest::Client,
    token: &str,
) -> Result<Vec<PullRequest>, AppError> {
    search_all(http, token, AUTHORED_SEARCH).await
}

pub async fn list_review_pull_requests(
    http: &reqwest::Client,
    token: &str,
) -> Result<Vec<PullRequest>, AppError> {
    let requested = search_all(http, token, REVIEW_REQUESTED_SEARCH).await?;
    let reviewed = search_all(http, token, REVIEWED_BY_SEARCH).await?;
    Ok(merge_pull_requests(requested, reviewed))
}

async fn search_all(
    http: &reqwest::Client,
    token: &str,
    query: &str,
) -> Result<Vec<PullRequest>, AppError> {
    let mut cursor: Option<String> = None;
    let mut seen_cursors = HashSet::new();
    let mut pull_requests = Vec::new();

    for _ in 0..MAX_PAGES {
        let data = graphql(
            http,
            token,
            SEARCH_QUERY,
            json!({
                "searchQuery": query,
                "cursor": cursor,
            }),
        )
        .await?;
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

#[derive(serde::Serialize)]
struct GraphQlBody<'a> {
    query: &'a str,
    variables: Value,
}

async fn graphql(
    http: &reqwest::Client,
    token: &str,
    query: &str,
    variables: Value,
) -> Result<Value, AppError> {
    let response = http
        .post(GITHUB_GRAPHQL)
        .bearer_auth(token)
        .header(reqwest::header::ACCEPT, "application/json")
        .json(&GraphQlBody { query, variables })
        .send()
        .await
        .map_err(|_| AppError::GithubRequestFailed)?;

    if response.status() == StatusCode::UNAUTHORIZED {
        return Err(AppError::GithubUnauthorized);
    }
    if !response.status().is_success() {
        return Err(AppError::GithubRequestFailed);
    }

    let body: Value = response
        .json()
        .await
        .map_err(|_| AppError::GithubRequestFailed)?;
    if unauthenticated(&body) {
        return Err(AppError::GithubUnauthorized);
    }
    if body
        .get("errors")
        .and_then(Value::as_array)
        .is_some_and(|errors| !errors.is_empty())
    {
        return Err(AppError::GithubRequestFailed);
    }
    body.get("data")
        .filter(|data| !data.is_null())
        .cloned()
        .ok_or(AppError::GithubRequestFailed)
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

fn merge_pull_requests(primary: Vec<PullRequest>, secondary: Vec<PullRequest>) -> Vec<PullRequest> {
    let mut seen = HashSet::new();
    let mut merged = Vec::with_capacity(primary.len() + secondary.len());
    for pull_request in primary.into_iter().chain(secondary) {
        if seen.insert((pull_request.repository.clone(), pull_request.number)) {
            merged.push(pull_request);
        }
    }
    merged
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

    fn sample(repository: &str, number: u64, title: &str) -> PullRequest {
        PullRequest {
            repository: repository.to_string(),
            number,
            title: title.to_string(),
            url: format!("https://github.com/{repository}/pull/{number}"),
            is_draft: false,
            author: "octocat".to_string(),
            head_ref_name: "feature".to_string(),
            base_ref_name: "main".to_string(),
            approvers: Vec::new(),
            commenters: Vec::new(),
            changes_requested: Vec::new(),
            waiting_reviewers: Vec::new(),
            requested_users: Vec::new(),
            requested_teams: Vec::new(),
        }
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
    fn merge_keeps_the_first_pull_request_when_ids_match() {
        let requested = vec![sample("team/repo", 1, "requested")];
        let reviewed = vec![
            sample("team/repo", 1, "reviewed duplicate"),
            sample("team/repo", 2, "reviewed only"),
        ];
        let merged = merge_pull_requests(requested, reviewed);
        assert_eq!(merged.len(), 2);
        assert_eq!(merged[0].title, "requested");
        assert_eq!(merged[1].number, 2);
    }
}
