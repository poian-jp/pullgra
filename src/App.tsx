import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";
import {
  AppBar,
  Badge,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Drawer,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import WindowHeaderControlls from "./components/common/WindowHeaderControlls";
import WindowDragOverlay from "./components/common/WindowDragOverlay";
import RefreshIcon from "@mui/icons-material/Refresh";
import GitHubIcon from "@mui/icons-material/GitHub";
import { useGitHubCli, type GitHubCliPhase } from "./hooks/useGitHubCli";
import GitHubCliDialog, { type GitHubCliDialogPhase } from "./modals/GitHubCliDialog";
import { AccountCircle } from "@mui/icons-material";
import UserSettingsPopover from "./components/settings/UserSettingsPopover";

function cliDialogPhase(phase: GitHubCliPhase): GitHubCliDialogPhase {
  if (phase === "missing" || phase === "logged_out") {
    return phase;
  }
  return "consent";
}

function App() {
  const [greetMsg, setGreetMsg] = useState("");
  const [name, setName] = useState("");
  const { phase, login, loadError, accept, retry } = useGitHubCli();
  const [appBar, setAppBar] = useState<HTMLElement | null>(null);
  const [snackbarLogin, setSnackbarLogin] = useState("");
  const cliDialogOpen = phase === "consent" || phase === "missing" || phase === "logged_out";
  const [userSettingsPopoverAnchorEl, setUserSettingsPopoverAnchorEl] = useState<HTMLElement | null>(null);
  const [completeSetupSnackbarOpen, setCompleteSetupSnackbarOpen] = useState(false);

  const userSettingsPopoverOpen = Boolean(userSettingsPopoverAnchorEl);
  const handleUserSettingsPopoverOpen = (event: React.MouseEvent<HTMLElement>) => {
    setUserSettingsPopoverAnchorEl(event.currentTarget);
  };
  const handleUserSettingsPopoverClose = () => {
    setUserSettingsPopoverAnchorEl(null);
  };

  async function greet() {
    // Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
    setGreetMsg(await invoke("greet", { name }));
  }

  async function completeGhCli(action: () => Promise<string | undefined>) {
    const next = await action();
    if (next) {
      setSnackbarLogin(next);
      setCompleteSetupSnackbarOpen(true);
    }
    return next;
  }

  const drawerWidth = 240;

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <WindowDragOverlay target={appBar} />
      <AppBar
        ref={setAppBar}
        data-tauri-drag-region="deep"
        position="fixed"
        sx={{
          zIndex: (theme) => theme.zIndex.drawer + 1,
          color: '#fff',
          background: 'linear-gradient(to right, #1683f7, #14b4a9) !important',
        }}
        style={{
          userSelect: 'none',
          WebkitUserSelect: 'none',
          cursor: 'default',
        }}
        color="default"
        elevation={0}
      >

        <LinearProgress sx={{ height: 3 }} color="inherit" />
        <Toolbar sx={{
          paddingLeft: "8px !important",
          paddingRight: "8px !important",
          color: "inherit",
          "& .MuiIconButton-root": { color: "inherit" },
          "& .MuiSvgIcon-root": { color: "inherit" },
          "& .MuiTab-root": { color: "inherit", opacity: 0.7 },
          "& .MuiTab-root.Mui-selected": { color: "inherit", opacity: 1 },
          "& .MuiTabs-indicator": { backgroundColor: "#fff" },
          "& .MuiTypography-root": { color: "inherit" },
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', flexGrow: 1 }}>
            <Tooltip title="最新の情報を取得" sx={{ mr: 1 }}>
              <IconButton>
                <RefreshIcon />
              </IconButton>
            </Tooltip>
            <Tabs value={"my"}>
              <Tab value="my" label="自分のプルリク" />
              <Tab value="requests" label="レビュー依頼" />
            </Tabs>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', mr: 1 }}>
              <img src="/pullgra-logo-white.webp" height={16} />
            </Box>
            <Tooltip title="ユーザー">
              <IconButton
                disabled={!login}
                onClick={handleUserSettingsPopoverOpen}
              >
                <AccountCircle />
              </IconButton>
            </Tooltip>
            <UserSettingsPopover
              open={userSettingsPopoverOpen}
              onClose={handleUserSettingsPopoverClose}
              anchorEl={userSettingsPopoverAnchorEl}
              githubLogin={login}
            />
            <WindowHeaderControlls />
          </Box>
        </Toolbar>
      </AppBar>
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          '& .MuiDrawer-paper': { width: drawerWidth, boxSizing: 'border-box' },
        }}
      >
        <Toolbar />
        <List
          sx={{ mt: 1}}
          dense
        >
          <ListItem disablePadding>
            <ListItemButton>
              <ListItemIcon>
                <Badge color="primary" badgeContent={10}>
                  <GitHubIcon />
                </Badge>
              </ListItemIcon>
              <ListItemText primary="team/repo1" />
            </ListItemButton>
          </ListItem>
          <ListItem disablePadding>
            <ListItemButton>
              <ListItemIcon>
                <GitHubIcon />
              </ListItemIcon>
              <ListItemText primary="team/repo2" />
            </ListItemButton>
          </ListItem>
        </List>
      </Drawer>
      <Box component="main" sx={{ flexGrow: 1, p: 3 }}>
        <Toolbar />
        <Stack
          component="form"
          spacing={2}
          sx={{ maxWidth: 360 }}
          onSubmit={(event) => {
            event.preventDefault();
            greet();
          }}
        >
          <TextField
            label="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" variant="contained">
            Greet
          </Button>
          <Typography>{greetMsg}</Typography>
        </Stack>
      </Box>
      <GitHubCliDialog
        open={cliDialogOpen}
        phase={cliDialogPhase(phase)}
        onAccept={() => completeGhCli(accept)}
        onRetry={() => completeGhCli(retry)}
      />
      <Snackbar
        open={completeSetupSnackbarOpen}
        onClose={() => setCompleteSetupSnackbarOpen(false)}
        message={`GitHub との連携が完了しました。${snackbarLogin} でログインしています。`}
        autoHideDuration={3000}
        color="success"
      />
      <Dialog open={loadError.length > 0} onClose={() => undefined}>
        <DialogTitle>起動できません</DialogTitle>
        <DialogContent>
          <Typography variant="body2">{loadError}</Typography>
        </DialogContent>
      </Dialog>
    </Box>
  );
}

export default App;
