import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { vaultSetup } from "../lib/backend";
import { commandErrorMessage, messageFor } from "../lib/commandError";
import CheckIcon from "@mui/icons-material/Check";
import GitHubTokenRequiredScopes from "../components/settings/GitHubTokenRequiredScopes";

type VaultSetupDialogProps = {
  open: boolean;
  onCompleted: () => void;
};

const VaultSetupDialog = ({ open, onCompleted }: VaultSetupDialogProps) => {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState<'welcome-token' | 'password'>('welcome-token');

  const onSubmit = async () => {
    if (password !== confirmPassword) {
      setError(messageFor("password_mismatch"));
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await vaultSetup(password, token);
      setPassword("");
      setConfirmPassword("");
      setToken("");
      setCurrentStep('welcome-token');
      onCompleted();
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
          <img src="/pullgra-logo.webp" height={42} />
          <Typography variant="h6">ようこそ</Typography>

          {
            currentStep === 'welcome-token' && (
              <Typography variant="body2" color="text.secondary">
                GitHub のトークンを設定して、さっそくはじめましょう！
              </Typography>
            )
          }
          {
            currentStep === 'password' && (
              <Typography variant="body2" color="text.secondary">
                入力いただいたトークンは、安全のためパスワードで暗号化して保存します。このパスワードは起動時に毎度入力が必要になりますので、忘れないようにご注意ください。
              </Typography>
            )
          }

        </Stack>
        <Stack
          component="form"
          spacing={2}
          sx={{ pt: 1 }}
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
        >
          {
            currentStep === 'welcome-token' && (
              <>
                <TextField
                  label="GitHub トークン"
                  type="password"
                  value={token}
                  autoComplete="off"
                  onChange={(event) => setToken(event.target.value)}
                />
                <GitHubTokenRequiredScopes />
              </>
            )
          }
          {
            currentStep === 'password' && (
              <>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <TextField
                    label="パスワード"
                    type="password"
                    value={password}
                    autoFocus
                    autoComplete="new-password"
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <TextField
                    label="パスワード（確認）"
                    type="password"
                    value={confirmPassword}
                    autoComplete="new-password"
                    onChange={(event) => setConfirmPassword(event.target.value)}
                  />
                </Box>
                <Alert variant="outlined" severity="warning">
                  <Typography variant="body2">
                    パスワードは8文字以上で設定してください。<br />
                    万が一パスワードを忘れてしまった場合は、初期化・再設定が必要になりますのでご注意ください。
                  </Typography>
                </Alert>
              </>
            )
          }
          {error ? (
            <Typography variant="body2" color="error">
              {error}
            </Typography>
          ) : null}
          <DialogActions sx={{ px: 0 }}>
            {currentStep === 'welcome-token' ? (
              <Button onClick={() => setCurrentStep('password')} variant="outlined">
                次へ
              </Button>
            ) : (
              <>
                <Button
                  onClick={() => setCurrentStep('welcome-token')}
                  variant="outlined"
                  disabled={submitting}
                >
                  戻る
                </Button>
                <Button
                  onClick={() => void onSubmit()}
                  variant="contained"
                  startIcon={<CheckIcon />}
                  disabled={submitting}
                  loading={submitting}
                >
                  完了
                </Button>
              </>
            )}
          </DialogActions>
        </Stack>
      </DialogContent>
    </Dialog>
  );
};

export default VaultSetupDialog;
