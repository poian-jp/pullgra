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
import { deleteAccount, saveAccount, vaultLock } from "../lib/backend";
import { commandErrorMessage, messageFor } from "../lib/commandError";

type AccountSettingsDialogProps = {
  open: boolean;
  login: string;
  onClose: () => void;
  onChanged: () => void;
  onLocked: () => void;
  onDeleted: () => void;
};

const AccountSettingsDialog = ({
  open,
  login,
  onClose,
  onChanged,
  onLocked,
  onDeleted,
}: AccountSettingsDialogProps) => {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const close = () => {
    setToken("");
    setError("");
    setInfo("");
    setConfirmDelete(false);
    onClose();
  };

  const onDelete = async () => {
    setSubmitting(true);
    setError("");
    setInfo("");
    try {
      await deleteAccount("github");
      setToken("");
      setConfirmDelete(false);
      onDeleted();
    } catch (caught) {
      setConfirmDelete(false);
      setError(commandErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  const onSave = async () => {
    setSubmitting(true);
    setError("");
    setInfo("");
    try {
      await saveAccount("github", token);
      setToken("");
      setInfo(messageFor("saved"));
      onChanged();
    } catch (caught) {
      setError(commandErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  const onLock = async () => {
    setSubmitting(true);
    setError("");
    try {
      await vaultLock();
      setToken("");
      setInfo("");
      onLocked();
    } catch (caught) {
      setError(commandErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="xs">
      <DialogTitle>設定</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            GitHub
          </Typography>
          <Typography variant="body1">{login}</Typography>
          <Button
            color="error"
            variant="outlined"
            disabled={submitting}
            onClick={() => setConfirmDelete(true)}
          >
            トークンを削除
          </Button>
          <TextField
            label="新しいトークン"
            type="password"
            value={token}
            autoComplete="off"
            onChange={(event) => setToken(event.target.value)}
          />
          {error ? (
            <Typography variant="body2" color="error">
              {error}
            </Typography>
          ) : null}
          {info ? (
            <Typography variant="body2" color="text.secondary">
              {info}
            </Typography>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => void onLock()} disabled={submitting} color="inherit">
          ロック
        </Button>
        <Button onClick={close} color="inherit">
          閉じる
        </Button>
        <Button
          onClick={() => void onSave()}
          variant="contained"
          disabled={submitting || token.length === 0}
        >
          更新
        </Button>
      </DialogActions>
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} fullWidth maxWidth="xs">
        <DialogTitle>トークンを削除しますか？</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            GitHub のトークンを削除します。登録がなくなると、パスワードも破棄されます。
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)} disabled={submitting} color="inherit">
            キャンセル
          </Button>
          <Button onClick={() => void onDelete()} disabled={submitting} color="error" variant="contained">
            削除
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
};

export default AccountSettingsDialog;
