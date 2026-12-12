import { useState } from "react";
import { GitHub, LinkOff, Refresh } from "@mui/icons-material";
import {
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    List,
    ListItem,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Popover,
    TextField,
    Typography,
} from "@mui/material";
import { deleteAccount, saveAccount } from "../../lib/backend";
import { commandErrorMessage } from "../../lib/commandError";
import GitHubTokenRequiredScopes from "./GitHubTokenRequiredScopes";

type UserSettingsPopoverProps = {
    open: boolean;
    onClose: () => void;
    anchorEl: HTMLElement | null;
    githubLogin?: string;
    onUpdated: () => void;
}

const UserSettingsPopover = ({ open, onClose, anchorEl, githubLogin, onUpdated }: UserSettingsPopoverProps) => {
    const [tokenOpen, setTokenOpen] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [token, setToken] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const openTokenChange = () => {
        setError("");
        setToken("");
        setTokenOpen(true);
        onClose();
    };

    const openDeleteConfirm = () => {
        setError("");
        setConfirmDelete(true);
        onClose();
    };

    const onSave = async () => {
        setSubmitting(true);
        setError("");
        try {
            await saveAccount("github", token);
            setToken("");
            setTokenOpen(false);
            onUpdated();
        } catch (caught) {
            setError(commandErrorMessage(caught));
        } finally {
            setSubmitting(false);
        }
    };

    const onDelete = async () => {
        setSubmitting(true);
        setError("");
        try {
            await deleteAccount("github");
            setConfirmDelete(false);
            onUpdated();
        } catch (caught) {
            setError(commandErrorMessage(caught));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <>
            <Popover
                open={open}
                onClose={onClose}
                anchorEl={anchorEl}
                anchorOrigin={{
                    vertical: "bottom",
                    horizontal: "right",
                }}
                transformOrigin={{
                    vertical: "top",
                    horizontal: "right",
                }}
            >
                <List>
                    <ListItem>
                        <ListItemIcon>
                            <GitHub />
                        </ListItemIcon>
                        <ListItemText 
                            primary={<strong>{githubLogin}</strong>}
                            secondary={<Typography variant="body2">GitHub と連携しています</Typography>}
                        />
                    </ListItem>
                    <Divider sx={{ mb: 1 }} />
                    <ListItemButton dense onClick={openTokenChange} disabled={submitting}>
                        <ListItemIcon>
                            <Refresh />
                        </ListItemIcon>
                        <ListItemText primary="トークンの変更" />
                    </ListItemButton>
                    <ListItemButton dense onClick={openDeleteConfirm} disabled={submitting}>
                        <ListItemIcon>
                            <LinkOff color="error" />
                        </ListItemIcon>
                        <ListItemText primary="連携解除" sx={{ color: "error.main" }} />
                    </ListItemButton>
                </List>
            </Popover>
            <Dialog open={tokenOpen} onClose={() => setTokenOpen(false)} fullWidth maxWidth="xs">
                <DialogTitle>トークンの変更</DialogTitle>
                <DialogContent>
                    <Typography variant="body2">
                        GitHub の Personal Access Token を入力してください
                    </Typography>
                    <TextField
                        label="新しいトークン"
                        type="password"
                        value={token}
                        autoComplete="off"
                        fullWidth
                        sx={{ mt: 1 }}
                        onChange={(event) => setToken(event.target.value)}
                    />
                    {error ? (
                        <Typography variant="body2" color="error" sx={{ mt: 1 }}>
                            {error}
                        </Typography>
                    ) : null}
                    <GitHubTokenRequiredScopes />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setTokenOpen(false)} disabled={submitting} color="inherit">
                        キャンセル
                    </Button>
                    <Button
                        onClick={() => void onSave()}
                        variant="contained"
                        disabled={submitting || token.length === 0}
                    >
                        更新
                    </Button>
                </DialogActions>
            </Dialog>
            <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} fullWidth maxWidth="xs">
                <DialogTitle>GitHub との連携を解除しますか？</DialogTitle>
                <DialogContent>
                    <Typography variant="body2">
                        解除すると GitHub のトークンと、初期設定時に設定したパスワードがこのアプリケーションから削除されます。
                    </Typography>
                    {error ? (
                        <Typography variant="body2" color="error" sx={{ mt: 1 }}>
                            {error}
                        </Typography>
                    ) : null}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setConfirmDelete(false)} disabled={submitting} color="inherit">
                        キャンセル
                    </Button>
                    <Button onClick={() => void onDelete()} disabled={submitting} color="error" variant="contained">
                        解除
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
};

export default UserSettingsPopover;
