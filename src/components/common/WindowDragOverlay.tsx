import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Box } from "@mui/material";

type WindowDragOverlayProps = {
  target: HTMLElement | null;
};

const WindowDragOverlay = ({ target }: WindowDragOverlayProps) => {
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    if (!target) {
      return;
    }
    const update = () => setHeight(target.getBoundingClientRect().height);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(target);
    return () => observer.disconnect();
  }, [target]);

  if (height === 0) {
    return null;
  }

  return createPortal(
    <Box
      data-tauri-drag-region="deep"
      sx={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        height,
        zIndex: (theme) => theme.zIndex.modal + 1,
        pointerEvents: "none",
        // Only this strip receives clicks while a dialog is open, so the header can drag the window.
        "body:has(.MuiDialog-root) &": {
          pointerEvents: "auto",
        },
      }}
    />,
    document.body,
  );
};

export default WindowDragOverlay;
