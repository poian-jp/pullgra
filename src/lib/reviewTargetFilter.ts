const EXCLUDED_REVIEW_TARGETS_STORAGE_KEY = "excludedReviewTargets";

export function loadExcludedReviewTargetIds(): string[] {
  try {
    const raw = localStorage.getItem(EXCLUDED_REVIEW_TARGETS_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function saveExcludedReviewTargetIds(excludedIds: string[]) {
  try {
    localStorage.setItem(EXCLUDED_REVIEW_TARGETS_STORAGE_KEY, JSON.stringify(excludedIds));
  } catch {
    // Keep the in-memory selection even if persistence fails.
  }
}
