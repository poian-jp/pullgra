import { GitHub } from "@mui/icons-material";
import {
    List,
    ListItem,
    ListItemIcon,
    ListItemText,
    Popover,
    Typography,
} from "@mui/material";

type UserSettingsPopoverProps = {
    open: boolean;
    onClose: () => void;
    anchorEl: HTMLElement | null;
    githubLogin?: string;
}

const UserSettingsPopover = ({ open, onClose, anchorEl, githubLogin }: UserSettingsPopoverProps) => {
    return (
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
                        secondary={<Typography variant="body2">認証は GitHub CLI で管理しています</Typography>}
                    />
                </ListItem>
            </List>
        </Popover>
    );
};

export default UserSettingsPopover;
