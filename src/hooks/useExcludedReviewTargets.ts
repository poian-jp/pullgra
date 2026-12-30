import { useCallback, useState } from "react";
import {
  loadExcludedReviewTargetIds,
  saveExcludedReviewTargetIds,
} from "../lib/reviewTargetFilter";

export function useExcludedReviewTargets() {
  const [excludedIds, setExcludedIds] = useState<ReadonlySet<string>>(
    () => new Set(loadExcludedReviewTargetIds()),
  );

  const setSelectedTargetIds = useCallback((optionIds: readonly string[], selectedIds: readonly string[]) => {
    setExcludedIds((current) => {
      const optionSet = new Set(optionIds);
      const selectedSet = new Set(selectedIds);
      const next = new Set([...current].filter((id) => !optionSet.has(id)));
      for (const id of optionIds) {
        if (!selectedSet.has(id)) {
          next.add(id);
        }
      }
      saveExcludedReviewTargetIds([...next]);
      return next;
    });
  }, []);

  return { excludedIds, setSelectedTargetIds };
}
