import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { getCurrentWindow } from "@tauri-apps/api/window";
import CloseIcon from "@mui/icons-material/Close";

type ConfirmAppQuitModalProps = {
    open: boolean;
    onClose: () => void | (() => Promise<void>);
};

const ConfirmAppQuitModal = ({ open, onClose }: ConfirmAppQuitModalProps) => {
    const onQuit = async () => {
        const appWindow = getCurrentWindow();
        await appWindow.close();
    }

    return (
        <Dialog open={open} onClose={onClose}>
            <DialogTitle>Pullgraを終了しますか？</DialogTitle>
            <DialogContent sx={{ fontSize: "0.85rem" }}>プルリクエストに関する各種通知を受け取ることができなくなります</DialogContent>
            <DialogActions>
                <Button onClick={onClose} color="inherit">キャンセル</Button>
                <Button onClick={onQuit} startIcon={<CloseIcon />} color="error" variant="contained" disableElevation>
                    <strong>終了</strong>
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default ConfirmAppQuitModal;