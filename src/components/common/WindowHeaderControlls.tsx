import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Box, IconButton, Tooltip } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ConfirmAppQuitModal from "../../modals/ConfirmAppQuitModal";
import MinimizeIcon from "@mui/icons-material/Minimize";

export default function WindowHeaderControlls() {
    const [isInTauriEnvironment, setIsInTauriEnvironment] = useState(false);
    const [confirmAppQuitModalOpen, setConfirmAppQuitModalOpen] = useState(false);
    const slotRef = useRef<HTMLDivElement>(null);
    const [slot, setSlot] = useState<{ top: number; left: number; height: number } | null>(null);

    useEffect(() => {
        if (!("__TAURI_INTERNALS__" in window)) {
            setIsInTauriEnvironment(false);
            return;
        }
        setIsInTauriEnvironment(true);
    }, []);

    useLayoutEffect(() => {
        if (!isInTauriEnvironment) {
            return;
        }
        const element = slotRef.current;
        if (!element) {
            return;
        }
        const update = () => {
            const rect = element.getBoundingClientRect();
            setSlot({ top: rect.top, left: rect.left, height: rect.height });
        };
        update();
        const observer = new ResizeObserver(update);
        observer.observe(element);
        window.addEventListener("resize", update);
        return () => {
            observer.disconnect();
            window.removeEventListener("resize", update);
        };
    }, [isInTauriEnvironment]);

    async function minimizeWindow() {
        await getCurrentWindow().minimize();
    }

    const buttons = (
        <>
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
        </>
    );

    return (
        isInTauriEnvironment ? (
            <>
                <Box ref={slotRef} aria-hidden sx={{ display: "flex", visibility: "hidden" }}>
                    <IconButton size="small"><MinimizeIcon /></IconButton>
                    <IconButton size="small"><CloseIcon /></IconButton>
                </Box>
                {slot ? createPortal(
                    <Box
                        sx={{
                            position: "fixed",
                            top: slot.top,
                            left: slot.left,
                            height: slot.height,
                            display: "flex",
                            alignItems: "center",
                            color: "#fff",
                            zIndex: (theme) => theme.zIndex.modal + 2,
                            "& .MuiIconButton-root": { color: "inherit" },
                            "& .MuiSvgIcon-root": { color: "inherit" },
                        }}
                    >
                        {buttons}
                        <ConfirmAppQuitModal
                            open={confirmAppQuitModalOpen}
                            onClose={() => setConfirmAppQuitModalOpen(false)}
                        />
                    </Box>,
                    document.body,
                ) : null}
            </>
        ) : null
    );
}
