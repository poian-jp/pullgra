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
import { useReviewPullRequests } from "./hooks/useReviewPullRequests";
import { useReviewTargets } from "./hooks/useReviewTargets";
import { useExcludedReviewTargets } from "./hooks/useExcludedReviewTargets";
import GitHubCliDialog, { type GitHubCliDialogPhase } from "./modals/GitHubCliDialog";
import { AccountCircle } from "@mui/icons-material";
import UserSettingsPopover from "./components/settings/UserSettingsPopover";
import { MyRequestsScreen } from "./components/myRequests/MyRequestsScreen";
import { ReviewRequestsScreen } from "./components/reviewRequests/ReviewRequestsScreen";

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
  const {
    pullRequests,
    loading,
    error,
    settled,
    reload,
  } = useAuthoredPullRequests(githubReady);
  const {
    pullRequests: reviewPullRequests,
    loading: reviewLoading,
    error: reviewError,
    settled: reviewSettled,
    reload: reloadReviewPullRequests,
  } = useReviewPullRequests(githubReady);
  const {
    reviewTargets,
    loading: reviewTargetsLoading,
    reload: reloadReviewTargets,
  } = useReviewTargets(githubReady);
  const { excludedIds, setSelectedTargetIds } = useExcludedReviewTargets();
  const [tab, setTab] = useState<AppTab>("my");
  const activeLoading = tab === "my" ? loading : reviewLoading || reviewTargetsLoading;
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
          sx={{ height: 3, visibility: activeLoading ? "visible" : "hidden" }}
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
                  if (tab === "my") {
                    void reload();
                    return;
                  }
                  void reloadReviewPullRequests();
                  void reloadReviewTargets();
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
      <Box
        sx={{
          display: tab === "requests" ? "flex" : "none",
          flex: 1,
          minWidth: 0,
          minHeight: 0,
        }}
      >
        <ReviewRequestsScreen
          pullRequests={reviewPullRequests}
          reviewTargets={reviewTargets}
          excludedTargetIds={excludedIds}
          onSelectedTargetIdsChange={setSelectedTargetIds}
          loading={reviewLoading}
          error={reviewError}
          settled={reviewSettled}
        />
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
