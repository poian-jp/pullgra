import { useCallback, useEffect, useRef, useState } from "react";
import { listAuthoredPullRequests, type PullRequest } from "../lib/backend";
import { commandErrorMessage } from "../lib/commandError";

export function useAuthoredPullRequests(enabled: boolean) {
  const [pullRequests, setPullRequests] = useState<PullRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [settled, setSettled] = useState(false);
  const requestId = useRef(0);

  const reload = useCallback(async () => {
    if (!enabled) {
      return;
    }
    const id = requestId.current + 1;
    requestId.current = id;
    setLoading(true);
    try {
      const next = await listAuthoredPullRequests("github");
      if (requestId.current !== id) {
        return;
      }
      setPullRequests(next);
      setError("");
    } catch (caught) {
      if (requestId.current !== id) {
        return;
      }
      setError(commandErrorMessage(caught));
    } finally {
      if (requestId.current === id) {
        setLoading(false);
        setSettled(true);
      }
    }
  }, [enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { pullRequests, loading, error, settled, reload };
}
