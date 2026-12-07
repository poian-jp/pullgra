use reqwest::StatusCode;
use serde_json::{Value, json};

use crate::error::AppError;

const GITHUB_GRAPHQL: &str = "https://api.github.com/graphql";
const VIEWER_QUERY: &str = "query { viewer { login } }";

pub async fn verify_token(http: &reqwest::Client, token: &str) -> Result<String, AppError> {
    let data = graphql(http, token, VIEWER_QUERY, json!({})).await?;
    data.get("viewer")
        .and_then(|viewer| viewer.get("login"))
        .and_then(|login| login.as_str())
        .filter(|login| !login.is_empty())
        .map(str::to_string)
        .ok_or(AppError::GithubRequestFailed)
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
