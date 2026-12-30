import { useCallback, useEffect, useRef, useState } from "react";
import { listReviewTargets, type ReviewTargets } from "../lib/backend";

export function useReviewTargets(enabled: boolean) {
  const [reviewTargets, setReviewTargets] = useState<ReviewTargets | null>(null);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    if (!enabled) {
      return;
    }
    const id = requestId.current + 1;
    requestId.current = id;
    setLoading(true);
    try {
      const next = await listReviewTargets("github");
      if (requestId.current !== id) {
        return;
      }
      setReviewTargets(next);
    } catch {
      if (requestId.current !== id) {
        return;
      }
      setReviewTargets(null);
    } finally {
      if (requestId.current === id) {
        setLoading(false);
      }
    }
  }, [enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { reviewTargets, loading, reload };
}
