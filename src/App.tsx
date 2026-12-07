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
  Divider,
  Drawer,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  ListSubheader,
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
import SettingsIcon from "@mui/icons-material/Settings";
import RefreshIcon from "@mui/icons-material/Refresh";
import GitHubIcon from "@mui/icons-material/GitHub";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import StarIcon from "@mui/icons-material/Star";
import { useVault } from "./hooks/useVault";
import VaultSetupDialog from "./modals/VaultSetupDialog";
import VaultUnlockDialog from "./modals/VaultUnlockDialog";
import AccountSettingsDialog from "./modals/AccountSettingsDialog";

function App() {
  const [greetMsg, setGreetMsg] = useState("");
  const [name, setName] = useState("");
  const { status, loadError, githubLogin, settingsOpen, setSettingsOpen, refresh } = useVault();
  const [appBar, setAppBar] = useState<HTMLElement | null>(null);
  const setupOpen = status !== null && !status.initialized && loadError.length === 0;
  const unlockOpen = status !== null && status.initialized && !status.unlocked && loadError.length === 0;

  async function greet() {
    // Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
    setGreetMsg(await invoke("greet", { name }));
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
            <Box sx={{ display: 'flex', alignItems: 'end', flexDirection: 'column' }}>
              <img src="/pullgra-logo-white.webp" height={16} />
              {githubLogin ? (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <GitHubIcon sx={{ fontSize: 14 }} />
                  <Typography variant="body2">{githubLogin}</Typography>
                </Box>
              ) : null}
            </Box>
            <Divider orientation="vertical" flexItem sx={{ mx: 1 }} />
            <Tooltip title="設定">
              <IconButton
                disabled={!status?.unlocked}
                onClick={() => setSettingsOpen(true)}
              >
                <SettingsIcon />
              </IconButton>
            </Tooltip>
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
          disablePadding
          dense
          subheader={
            <ListSubheader>
              <strong>お気に入り</strong>
            </ListSubheader>
          }>
          <ListItem disablePadding secondaryAction={
            <IconButton>
              <StarIcon color="warning" />
            </IconButton>
          }>
            <ListItemButton>
              <ListItemIcon>
                <GitHubIcon />
              </ListItemIcon>
              <ListItemText primary="team/repo1" />
            </ListItemButton>
          </ListItem>
        </List>
        <List
          disablePadding
          dense
          subheader={
            <ListSubheader>
              <strong>一覧</strong>
            </ListSubheader>
          }
        >
          <ListItem disablePadding secondaryAction={
            <IconButton>
              <StarIcon color="warning" />
            </IconButton>
          }>
            <ListItemButton>
              <ListItemIcon>
                <Badge color="primary" badgeContent={10}>
                  <GitHubIcon />
                </Badge>
              </ListItemIcon>
              <ListItemText primary="team/repo1" />
            </ListItemButton>
          </ListItem>
          <ListItem disablePadding secondaryAction={
            <IconButton>
              <StarBorderIcon />
            </IconButton>
          }>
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
      <VaultSetupDialog open={setupOpen} onCompleted={() => void refresh()} />
      <VaultUnlockDialog open={unlockOpen} onUnlocked={() => void refresh()} />
      <AccountSettingsDialog
        open={settingsOpen}
        login={githubLogin ?? ""}
        onClose={() => setSettingsOpen(false)}
        onChanged={() => void refresh()}
        onLocked={() => {
          setSettingsOpen(false);
          void refresh();
        }}
        onDeleted={() => {
          setSettingsOpen(false);
          void refresh();
        }}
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
