import { useCallback, useEffect, useState } from "react";
import { vaultStatus, type VaultStatus } from "../lib/backend";
import { commandErrorMessage } from "../lib/commandError";

export function useVault() {
  const [status, setStatus] = useState<VaultStatus | null>(null);
  const [loadError, setLoadError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const next = await vaultStatus();
      setStatus(next);
      setLoadError("");
    } catch (caught) {
      setLoadError(commandErrorMessage(caught));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const githubLogin = status?.unlocked
    ? status.accounts.find((account) => account.provider === "github")?.login
    : undefined;

  return {
    status,
    loadError,
    githubLogin,
    settingsOpen,
    setSettingsOpen,
    refresh,
  };
}
