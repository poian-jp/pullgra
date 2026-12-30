import type { PullRequest } from "./backend";

export type RepoFlowEdge = {
  source: string;
  target: string;
};

export type RepoFlow = {
  repository: string;
  pullRequests: PullRequest[];
  branchRefs: string[];
  edges: RepoFlowEdge[];
};

export function prKey(pr: PullRequest): string {
  return `${pr.repository}#${pr.number}`;
}

export function branchKey(repository: string, refName: string): string {
  return `${repository}:${refName}`;
}

export function groupPrChains(prs: PullRequest[]): RepoFlow[] {
  const byRepo = new Map<string, PullRequest[]>();
  for (const pr of prs) {
    const list = byRepo.get(pr.repository) ?? [];
    list.push(pr);
    byRepo.set(pr.repository, list);
  }

  return [...byRepo.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([repository, repoPrs]) => groupRepo(repository, repoPrs));
}

function groupRepo(repository: string, repoPrs: PullRequest[]): RepoFlow {
  const byHead = new Map<string, PullRequest>();
  for (const pr of repoPrs) {
    if (!byHead.has(pr.head_ref_name)) {
      byHead.set(pr.head_ref_name, pr);
    }
  }

  const edges: RepoFlowEdge[] = [];
  const adjacency = new Map<string, string[]>();
  const branchRefs = new Set<string>();
  const pullRequests = [...repoPrs].sort((a, b) => a.number - b.number);

  for (const pr of pullRequests) {
    const source = prKey(pr);
    const parent = byHead.get(pr.base_ref_name);
    if (parent && prKey(parent) !== source) {
      const target = prKey(parent);
      if (!canReach(adjacency, target, source)) {
        addEdge(edges, adjacency, source, target);
      }
      continue;
    }

    branchRefs.add(pr.base_ref_name);
    addEdge(edges, adjacency, source, branchKey(repository, pr.base_ref_name));
  }

  return {
    repository,
    pullRequests,
    branchRefs: [...branchRefs].sort((a, b) => a.localeCompare(b)),
    edges,
  };
}

function addEdge(
  edges: RepoFlowEdge[],
  adjacency: Map<string, string[]>,
  source: string,
  target: string,
) {
  edges.push({ source, target });
  const next = adjacency.get(source) ?? [];
  next.push(target);
  adjacency.set(source, next);
}

function canReach(adjacency: Map<string, string[]>, from: string, to: string): boolean {
  const seen = new Set<string>();
  const stack = [from];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    if (current === to) {
      return true;
    }
    if (seen.has(current)) {
      continue;
    }
    seen.add(current);
    for (const next of adjacency.get(current) ?? []) {
      stack.push(next);
    }
  }
  return false;
}
