import type { PullRequest, ReviewTargets } from "./backend";

export type ReviewTargetOption = {
  id: string;
  label: string;
  kind: "user" | "team" | "other";
  count: number;
};

export const OTHER_TARGET_ID = "other";

function userTargetId(login: string) {
  return `user:${login}`;
}

function teamTargetId(slug: string) {
  return `team:${slug}`;
}

export function reviewTargetOptions(
  targets: ReviewTargets,
  pullRequests: PullRequest[],
): ReviewTargetOption[] {
  const counts = new Map<string, number>();
  for (const pullRequest of pullRequests) {
    const matched = matchedTargetIds(pullRequest, targets);
    for (const id of matched.length > 0 ? matched : [OTHER_TARGET_ID]) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }

  const options: Omit<ReviewTargetOption, "count">[] = [
    { id: userTargetId(targets.user), label: `自分（${targets.user}）`, kind: "user" },
    ...targets.teams.map(
      (team): Omit<ReviewTargetOption, "count"> => ({
        id: teamTargetId(team.slug),
        label: team.slug,
        kind: "team",
      }),
    ),
    { id: OTHER_TARGET_ID, label: "その他", kind: "other" },
  ];
  return options
    .map((option) => ({ ...option, count: counts.get(option.id) ?? 0 }))
    .filter((option) => option.count > 0);
}

function matchedTargetIds(pullRequest: PullRequest, targets: ReviewTargets): string[] {
  const ids: string[] = [];
  if (pullRequest.requested_users.includes(targets.user)) {
    ids.push(userTargetId(targets.user));
  }
  for (const team of targets.teams) {
    if (pullRequest.requested_teams.includes(team.slug)) {
      ids.push(teamTargetId(team.slug));
    }
  }
  return ids;
}

export function filterByReviewTargets(
  pullRequests: PullRequest[],
  targets: ReviewTargets,
  excludedIds: ReadonlySet<string>,
): PullRequest[] {
  return pullRequests.filter((pullRequest) => {
    const matched = matchedTargetIds(pullRequest, targets);
    if (matched.length === 0) {
      return !excludedIds.has(OTHER_TARGET_ID);
    }
    return matched.some((id) => !excludedIds.has(id));
  });
}
