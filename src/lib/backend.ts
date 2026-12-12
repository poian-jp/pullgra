import { invoke } from "@tauri-apps/api/core";

export type ProviderKind = "github" | "gitlab";

export type PullRequest = {
  repository: string;
  number: number;
  title: string;
  url: string;
  is_draft: boolean;
  author: string;
  head_ref_name: string;
  base_ref_name: string;
  approvers: string[];
  commenters: string[];
  changes_requested: string[];
  waiting_reviewers: string[];
  requested_users: string[];
  requested_teams: string[];
};

export function ghConsentStatus(): Promise<boolean> {
  return invoke("gh_consent_status");
}

export function acceptGhConsent(): Promise<void> {
  return invoke("accept_gh_consent");
}

export function githubLogin(): Promise<string> {
  return invoke("github_login");
}

export function listAuthoredPullRequests(provider: ProviderKind): Promise<PullRequest[]> {
  return invoke("list_authored_pull_requests", { provider });
}

export function listReviewPullRequests(provider: ProviderKind): Promise<PullRequest[]> {
  return invoke("list_review_pull_requests", { provider });
}
