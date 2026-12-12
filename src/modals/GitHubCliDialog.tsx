import { useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import { commandErrorMessage } from "../lib/commandError";

const GH_INSTALL_URL = "https://cli.github.com/";

export type GitHubCliDialogPhase = "consent" | "missing" | "logged_out";

type GitHubCliDialogProps = {
  open: boolean;
  phase: GitHubCliDialogPhase;
  onAccept: () => Promise<string | undefined>;
  onRetry: () => Promise<string | undefined>;
};

const GitHubCliDialog = ({ open, phase, onAccept, onRetry }: GitHubCliDialogProps) => {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const run = async (action: () => Promise<string | undefined>) => {
    setSubmitting(true);
    setError("");
    try {
      await action();
    } catch (caught) {
      setError(commandErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => undefined} fullWidth maxWidth="xs">
      <DialogContent>
        <Stack spacing={1} sx={{ alignItems: "center", pb: 2 }}>
          <img src="/pullgra-logo.webp" height={42} alt="" />
          <Typography variant="h6">{phase === "consent" ? "ようこそ" : "GitHub CLI"}</Typography>
          {phase === "consent" ? (
            <Typography variant="body2" color="text.secondary">
              プルリクエストの取得に GitHub CLI（gh）を使います。gh コマンドの実行を許可してください。
            </Typography>
          ) : null}
          {phase === "missing" ? (
            <Typography variant="body2" color="text.secondary">
              GitHub CLI（gh）が見つかりません。インストールしてから、再試行してください。
            </Typography>
          ) : null}
          {phase === "logged_out" ? (
            <Typography variant="body2" color="text.secondary">
              GitHub CLI にログインしていません。ターミナルで gh auth login を実行してから、再試行してください。
            </Typography>
          ) : null}
        </Stack>
        {phase === "missing" ? (
          <Typography variant="body2" sx={{ textAlign: "center" }}>
            <Link
              component="button"
              type="button"
              onClick={() => {
                void openUrl(GH_INSTALL_URL);
              }}
            >
              {GH_INSTALL_URL}
            </Link>
          </Typography>
        ) : null}
        {phase === "logged_out" ? (
          <Typography
            variant="body2"
            sx={{ textAlign: "center", fontFamily: "monospace" }}
          >
            gh auth login
          </Typography>
        ) : null}
        {error ? (
          <Typography variant="body2" color="error" sx={{ mt: 2 }}>
            {error}
          </Typography>
        ) : null}
        <DialogActions sx={{ px: 0, pt: 2 }}>
          {phase === "consent" ? (
            <Button
              onClick={() => void run(onAccept)}
              variant="contained"
              startIcon={<CheckIcon />}
              disabled={submitting}
              loading={submitting}
            >
              同意する
            </Button>
          ) : (
            <Button
              onClick={() => void run(onRetry)}
              variant="contained"
              disabled={submitting}
              loading={submitting}
            >
              再試行
            </Button>
          )}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
};

export default GitHubCliDialog;
