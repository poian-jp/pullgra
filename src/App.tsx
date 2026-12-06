import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";
import {
  AppBar,
  Badge,
  Box,
  Button,
  Chip,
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
import SettingsIcon from "@mui/icons-material/Settings";
import RefreshIcon from "@mui/icons-material/Refresh";
import GitHubIcon from "@mui/icons-material/GitHub";
import StarBorderIcon from "@mui/icons-material/StarBorder";
import StarIcon from "@mui/icons-material/Star";

function App() {
  const [greetMsg, setGreetMsg] = useState("");
  const [name, setName] = useState("");

  async function greet() {
    // Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
    setGreetMsg(await invoke("greet", { name }));
  }

  const drawerWidth = 240;

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <AppBar
        data-tauri-drag-region="deep"
        position="fixed"
        sx={{
          zIndex: (theme) => theme.zIndex.drawer + 1,
          borderBottom: (theme) => `1px solid ${theme.palette.divider}`,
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
        }}>
          <Box sx={{ flex: 1, display: 'flex', alignItems: 'center' }}>
            <Tooltip title="最新の情報を取得" sx={{ mr: 1 }}>
              <IconButton>
                <RefreshIcon />
              </IconButton>
            </Tooltip>
            <img src="/pullgra-logo.webp" height={24} />
          </Box>
          <div>
            <Tabs value={"my"}>
              <Tab value="my" label="自分のプルリク" />
              <Tab value="requests" label="レビュー依頼" />
            </Tabs>
          </div>
          <Box sx={{ flex: 1, display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
            <Tooltip title="設定">
              <IconButton>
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
    </Box>
  );
}

export default App;
