export const MAX_SELECTED_REPOSITORIES = 4;

export const REPO_COLORS = ["#E5F6F0", "#E3F1FB", "#F3EAF8", "#FDEFE4"] as const;

export type SelectedRepository = {
  repository: string;
  colorIndex: number;
};

export function repoColor(colorIndex: number): string {
  return REPO_COLORS[colorIndex] ?? REPO_COLORS[0];
}

export function toggleSelectedRepository(
  current: SelectedRepository[],
  repository: string,
): SelectedRepository[] {
  const index = current.findIndex((item) => item.repository === repository);
  if (index >= 0) {
    return current.filter((item) => item.repository !== repository);
  }
  if (current.length >= MAX_SELECTED_REPOSITORIES) {
    return current;
  }
  const used = new Set(current.map((item) => item.colorIndex));
  const colorIndex = REPO_COLORS.findIndex((_, slot) => !used.has(slot));
  if (colorIndex < 0) {
    return current;
  }
  return [...current, { repository, colorIndex }];
}

export function pruneSelectedRepositories(
  current: SelectedRepository[],
  repositories: readonly string[],
): SelectedRepository[] {
  const available = new Set(repositories);
  const next = current.filter((item) => available.has(item.repository));
  if (next.length === current.length) {
    return current;
  }
  return next;
}
