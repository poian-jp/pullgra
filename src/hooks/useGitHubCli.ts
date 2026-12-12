import { useCallback, useEffect, useState } from "react";
import { acceptGhConsent, ghConsentStatus, githubLogin } from "../lib/backend";
import { commandErrorCode, commandErrorMessage } from "../lib/commandError";

export type GitHubCliPhase = "loading" | "consent" | "missing" | "logged_out" | "ready" | "error";

export function useGitHubCli() {
  const [phase, setPhase] = useState<GitHubCliPhase>("loading");
  const [login, setLogin] = useState<string>();
  const [loadError, setLoadError] = useState("");

  const probe = useCallback(async () => {
    try {
      const next = await githubLogin();
      setLogin(next);
      setLoadError("");
      setPhase("ready");
      return next;
    } catch (caught) {
      setLogin(undefined);
      const code = commandErrorCode(caught);
      if (code === "gh_not_installed") {
        setLoadError("");
        setPhase("missing");
        return undefined;
      }
      if (code === "gh_not_logged_in") {
        setLoadError("");
        setPhase("logged_out");
        return undefined;
      }
      setLoadError(commandErrorMessage(caught));
      setPhase("error");
      return undefined;
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      const consented = await ghConsentStatus();
      if (!consented) {
        setLogin(undefined);
        setLoadError("");
        setPhase("consent");
        return;
      }
      await probe();
    } catch (caught) {
      setLogin(undefined);
      setLoadError(commandErrorMessage(caught));
      setPhase("error");
    }
  }, [probe]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const accept = useCallback(async () => {
    await acceptGhConsent();
    return probe();
  }, [probe]);

  return {
    phase,
    login,
    loadError,
    accept,
    retry: probe,
  };
}
