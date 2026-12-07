import { useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { vaultUnlock } from "../lib/backend";
import { commandErrorMessage } from "../lib/commandError";

type VaultUnlockDialogProps = {
  open: boolean;
  onUnlocked: () => void;
};

const VaultUnlockDialog = ({ open, onUnlocked }: VaultUnlockDialogProps) => {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async () => {
    setSubmitting(true);
    setError("");
    try {
      await vaultUnlock(password);
      setPassword("");
      onUnlocked();
    } catch (caught) {
      setError(commandErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={() => undefined} fullWidth maxWidth="xs">
      <DialogTitle>パスワードの確認</DialogTitle>
      <DialogContent>
        <Stack
          component="form"
          spacing={2}
          sx={{ pt: 1 }}
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
        >
          <Typography variant="body2" color="text.secondary">
            トークンを復号するためのパスワードを入力してください。
          </Typography>
          <TextField
            label="パスワード"
            type="password"
            value={password}
            autoFocus
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
          />
          {error ? (
            <Typography variant="body2" color="error">
              {error}
            </Typography>
          ) : null}
          <DialogActions sx={{ px: 0 }}>
            <Button type="submit" variant="contained" disabled={submitting || password.length === 0}>
              解錠
            </Button>
          </DialogActions>
        </Stack>
      </DialogContent>
    </Dialog>
  );
};

export default VaultUnlockDialog;
