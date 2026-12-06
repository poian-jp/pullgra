import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { IconButton, Tooltip } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ConfirmAppQuitModal from "../../modals/ConfirmAppQuitModal";
import MinimizeIcon from "@mui/icons-material/Minimize";

export default function WindowHeaderControlls() {
    const [isInTauriEnvironment, setIsInTauriEnvironment] = useState(false);
    const [confirmAppQuitModalOpen, setConfirmAppQuitModalOpen] = useState(false);

    useEffect(() => {
        if (!("__TAURI_INTERNALS__" in window)) {
            setIsInTauriEnvironment(false);
            return;
        }
        setIsInTauriEnvironment(true);
    }, []);

    async function minimizeWindow() {
        await getCurrentWindow().minimize();
    }

    return (
        isInTauriEnvironment ? (
            <div>
                <Tooltip title="最小化">
                    <IconButton aria-label="Minimize" onClick={() => minimizeWindow()} size="small">
                        <MinimizeIcon />
                    </IconButton>
                </Tooltip>
                <Tooltip title="pullgraを終了">
                    <IconButton aria-label="Close" onClick={() => setConfirmAppQuitModalOpen(true)} size="small">
                        <CloseIcon />
                    </IconButton>
                </Tooltip>

                <ConfirmAppQuitModal 
                    open={confirmAppQuitModalOpen}
                    onClose={() => setConfirmAppQuitModalOpen(false)}
                />
            </div>
        ) : null
    );
}
