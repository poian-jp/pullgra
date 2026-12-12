import { useState } from "react";
import "./App.css";
import {
  AppBar,
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Snackbar,
  Tab,
  Tabs,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import WindowHeaderControlls from "./components/common/WindowHeaderControlls";
import WindowDragOverlay from "./components/common/WindowDragOverlay";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useGitHubCli, type GitHubCliPhase } from "./hooks/useGitHubCli";
import { useAuthoredPullRequests } from "./hooks/useAuthoredPullRequests";
import GitHubCliDialog, { type GitHubCliDialogPhase } from "./modals/GitHubCliDialog";
import { AccountCircle } from "@mui/icons-material";
import UserSettingsPopover from "./components/settings/UserSettingsPopover";
import { MyRequestsScreen } from "./components/myRequests/MyRequestsScreen";

type AppTab = "my" | "requests";

function cliDialogPhase(phase: GitHubCliPhase): GitHubCliDialogPhase {
  if (phase === "missing" || phase === "logged_out") {
    return phase;
  }
  return "consent";
}

function App() {
  const { phase, login, loadError, accept, retry } = useGitHubCli();
  const githubReady = phase === "ready";
  const { pullRequests, loading, error, settled, reload } = useAuthoredPullRequests(githubReady);
  const [tab, setTab] = useState<AppTab>("my");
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

  async function completeGhCli(action: () => Promise<string | undefined>) {
    const next = await action();
    if (next) {
      setSnackbarLogin(next);
      setCompleteSetupSnackbarOpen(true);
    }
    return next;
  }

  return (
    <Box sx={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      <WindowDragOverlay target={appBar} />
      <AppBar
        ref={setAppBar}
        data-tauri-drag-region="deep"
        position="fixed"
        sx={{
          zIndex: (theme) => theme.zIndex.drawer + 1,
          color: "#fff",
          background: "linear-gradient(to right, #1683f7, #14b4a9) !important",
        }}
        style={{
          userSelect: "none",
          WebkitUserSelect: "none",
          cursor: "default",
        }}
        color="default"
        elevation={0}
      >
        <LinearProgress
          sx={{ height: 3, visibility: loading ? "visible" : "hidden" }}
          color="inherit"
        />
        <Toolbar
          sx={{
            paddingLeft: "8px !important",
            paddingRight: "8px !important",
            color: "inherit",
            "& .MuiIconButton-root": { color: "inherit" },
            "& .MuiSvgIcon-root": { color: "inherit" },
            "& .MuiTab-root": { color: "inherit", opacity: 0.7 },
            "& .MuiTab-root.Mui-selected": { color: "inherit", opacity: 1 },
            "& .MuiTabs-indicator": { backgroundColor: "#fff" },
            "& .MuiTypography-root": { color: "inherit" },
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", flexGrow: 1 }}>
            <Tooltip title="最新の情報を取得" sx={{ mr: 1 }}>
              <IconButton
                disabled={!githubReady}
                onClick={() => {
                  void reload();
                }}
              >
                <RefreshIcon />
              </IconButton>
            </Tooltip>
            <Tabs
              value={tab}
              onChange={(_, next: AppTab) => {
                setTab(next);
              }}
            >
              <Tab value="my" label="マイリクエスト" />
              <Tab value="requests" label="レビュー依頼" />
            </Tabs>
          </Box>
          <Box sx={{ display: "flex", alignItems: "center" }}>
            <Box sx={{ display: "flex", alignItems: "center", mr: 1 }}>
              <img src="/pullgra-logo-white.webp" height={16} />
            </Box>
            <Tooltip title="ユーザー">
              <IconButton disabled={!login} onClick={handleUserSettingsPopoverOpen}>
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
      <Box
        sx={{
          display: tab === "my" ? "flex" : "none",
          flex: 1,
          minWidth: 0,
          minHeight: 0,
        }}
      >
        <MyRequestsScreen
          pullRequests={pullRequests}
          loading={loading}
          error={error}
          settled={settled}
        />
      </Box>
      {tab === "requests" ? (
        <Box component="main" sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          <Toolbar />
          <Box sx={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", px: 3 }}>
            <Typography color="text.secondary">レビュー依頼は準備中です</Typography>
          </Box>
        </Box>
      ) : null}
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
