import { invoke } from "@tauri-apps/api/core";

export type ProviderKind = "github" | "gitlab";

export type AccountSummary = {
  provider: ProviderKind;
  login: string;
};

export type VaultStatus = {
  initialized: boolean;
  unlocked: boolean;
  accounts: AccountSummary[];
};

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

export function vaultStatus(): Promise<VaultStatus> {
  return invoke("vault_status");
}

export function vaultSetup(password: string, token: string): Promise<AccountSummary> {
  return invoke("vault_setup", { password, token });
}

export function vaultUnlock(password: string): Promise<VaultStatus> {
  return invoke("vault_unlock", { password });
}

export function vaultLock(): Promise<void> {
  return invoke("vault_lock");
}

export function saveAccount(provider: ProviderKind, token: string): Promise<AccountSummary> {
  return invoke("save_account", { provider, token });
}

export function deleteAccount(provider: ProviderKind): Promise<void> {
  return invoke("delete_account", { provider });
}

export function listAuthoredPullRequests(provider: ProviderKind): Promise<PullRequest[]> {
  return invoke("list_authored_pull_requests", { provider });
}

export function listReviewPullRequests(provider: ProviderKind): Promise<PullRequest[]> {
  return invoke("list_review_pull_requests", { provider });
}
