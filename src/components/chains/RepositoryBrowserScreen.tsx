import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Badge,
  Box,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import GitHubIcon from "@mui/icons-material/GitHub";
import { RepositoryGraph } from "./RepositoryGraph";
import type { PullRequest } from "../../lib/backend";
import { groupPrChains, type RepoFlow } from "../../lib/prChains";
import {
  MAX_SELECTED_REPOSITORIES,
  pruneSelectedRepositories,
  repoColor,
  toggleSelectedRepository,
  type SelectedRepository,
} from "../../lib/repoColors";

const DRAWER_WIDTH = 240;

type RepositoryBrowserScreenProps = {
  pullRequests: PullRequest[];
  loading: boolean;
  error: string;
  settled: boolean;
  drawerHeader?: ReactNode;
  emptyMainMessage?: string;
  hideEmptyList?: boolean;
};

type Pane = {
  item: SelectedRepository;
  repo: RepoFlow;
};

export function RepositoryBrowserScreen({
  pullRequests,
  loading,
  error,
  settled,
  drawerHeader,
  emptyMainMessage,
  hideEmptyList = false,
}: RepositoryBrowserScreenProps) {
  const repos = useMemo(() => groupPrChains(pullRequests), [pullRequests]);
  const [selected, setSelected] = useState<SelectedRepository[]>([]);

  useEffect(() => {
    setSelected((current) =>
      pruneSelectedRepositories(
        current,
        repos.map((repo) => repo.repository),
      ),
    );
  }, [repos]);

  const panes: Pane[] = selected.flatMap((item) => {
    const repo = repos.find((candidate) => candidate.repository === item.repository);
    return repo ? [{ item, repo }] : [];
  });
  const atMax = selected.length >= MAX_SELECTED_REPOSITORIES;
  const showEmptyList = settled && !loading && !error && repos.length === 0 && !hideEmptyList;

  return (
    <Box sx={{ display: "flex", flex: 1, minWidth: 0, minHeight: 0 }}>
      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          "& .MuiDrawer-paper": {
            width: DRAWER_WIDTH,
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
          },
        }}
      >
        <Toolbar />
        {drawerHeader}
        <Box sx={{ flex: 1, minHeight: 0, overflow: "auto" }}>
          {showEmptyList ? (
            <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 2 }}>
              表示できるプルリクエストはありません
            </Typography>
          ) : (
            <List dense sx={{ pt: 1 }}>
              {repos.map((repo) => {
                const selectedItem = selected.find((item) => item.repository === repo.repository);
                const color = selectedItem ? repoColor(selectedItem.colorIndex) : undefined;
                const blocked = atMax && !selectedItem;
                const button = (
                  <ListItemButton
                    selected={Boolean(selectedItem)}
                    onClick={() => {
                      setSelected((current) => toggleSelectedRepository(current, repo.repository));
                    }}
                    sx={{
                      bgcolor: color,
                      "&.Mui-selected": { bgcolor: color },
                      "&.Mui-selected:hover": { bgcolor: color },
                      "&:hover": { bgcolor: color ?? "action.hover" },
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 48 }}>
                      <Badge color="primary" badgeContent={repo.pullRequests.length} max={99}>
                        <GitHubIcon />
                      </Badge>
                    </ListItemIcon>
                    <ListItemText
                      primary={repo.repository}
                      slotProps={{ primary: { noWrap: true, title: repo.repository } }}
                    />
                  </ListItemButton>
                );
                return (
                  <ListItem key={repo.repository} disablePadding>
                    {blocked ? (
                      <Tooltip title="最大4件まで選択できます" placement="right">
                        {button}
                      </Tooltip>
                    ) : (
                      button
                    )}
                  </ListItem>
                );
              })}
            </List>
          )}
        </Box>
      </Drawer>
      <Box
        component="main"
        sx={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" }}
      >
        <Toolbar />
        {error ? (
          <CenteredMessage>{error}</CenteredMessage>
        ) : emptyMainMessage && panes.length === 0 ? (
          <CenteredMessage>{emptyMainMessage}</CenteredMessage>
        ) : panes.length === 0 ? (
          repos.length > 0 ? (
            <CenteredMessage>左の一覧からリポジトリを選択</CenteredMessage>
          ) : null
        ) : (
          <RepositoryPanes
            panes={panes}
            onDeselect={(repository) => {
              setSelected((current) => toggleSelectedRepository(current, repository));
            }}
          />
        )}
      </Box>
    </Box>
  );
}

function RepositoryPanes({ panes, onDeselect }: { panes: Pane[]; onDeselect: (repository: string) => void }) {
  const count = panes.length;
  return (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        display: "grid",
        gridTemplateColumns: count <= 2 ? "1fr" : "1fr 1fr",
        gridTemplateRows: count === 1 ? "1fr" : "1fr 1fr",
      }}
    >
      {panes.map((pane, index) => {
        const color = repoColor(pane.item.colorIndex);
        return (
          <Box
            key={pane.repo.repository}
            sx={{
              minWidth: 0,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              ...panePlacement(index, count),
              ...paneDivider(index, count),
            }}
          >
            <Box sx={{ display: "flex", justifyContent: "center", px: 1.5, pt: 1.5, pb: 0.5, minWidth: 0 }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.75,
                  maxWidth: "100%",
                  minWidth: 0,
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 999,
                  bgcolor: color,
                }}
              >
                <GitHubIcon sx={{ fontSize: 18, flexShrink: 0 }} />
                <Typography variant="body2" noWrap title={pane.repo.repository} sx={{ fontWeight: 500, minWidth: 0 }}>
                  {pane.repo.repository}
                </Typography>
                <IconButton
                  size="small"
                  aria-label={`${pane.repo.repository} を閉じる`}
                  onClick={() => {
                    onDeselect(pane.repo.repository);
                  }}
                  sx={{ flexShrink: 0 }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Box>
            </Box>
            <Box sx={{ flex: 1, minHeight: 0, position: "relative" }}>
              <Box sx={{ position: "absolute", inset: 0 }}>
                <RepositoryGraph flow={pane.repo} />
              </Box>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

function panePlacement(index: number, count: number) {
  if (count === 3) {
    if (index === 0) {
      return { gridColumn: 1, gridRow: 1 };
    }
    if (index === 1) {
      return { gridColumn: 1, gridRow: 2 };
    }
    return { gridColumn: 2, gridRow: "1 / span 2" };
  }
  if (count === 4) {
    return {
      gridColumn: Math.floor(index / 2) + 1,
      gridRow: (index % 2) + 1,
    };
  }
  return {};
}

function paneDivider(index: number, count: number) {
  if (count === 3) {
    return {
      borderRight: index < 2 ? 1 : 0,
      borderBottom: index === 0 ? 1 : 0,
      borderColor: "divider",
    };
  }
  if (count === 4) {
    const column = Math.floor(index / 2);
    const row = index % 2;
    return {
      borderRight: column === 0 ? 1 : 0,
      borderBottom: row === 0 ? 1 : 0,
      borderColor: "divider",
    };
  }
  const columns = count <= 2 ? 1 : 2;
  const column = index % columns;
  const row = Math.floor(index / columns);
  const rows = count === 1 ? 1 : 2;
  return {
    borderRight: column === columns - 1 ? 0 : 1,
    borderBottom: row === rows - 1 ? 0 : 1,
    borderColor: "divider",
  };
}

function CenteredMessage({ children }: { children: string }) {
  return (
    <Box sx={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", px: 3 }}>
      <Typography color="text.secondary" align="center">
        {children}
      </Typography>
    </Box>
  );
}
