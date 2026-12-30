import { Box, Card, CardContent, Chip, Stack, Typography } from "@mui/material";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import {
  PR_NODE_PADDING_X,
  PR_NODE_WIDTH,
  REVIEWER_CHIP_GAP,
  type PullRequestFlowNode,
} from "../../lib/prFlowLayout";
import { reviewerGroups } from "../../lib/reviewerGroups";

const handleStyle = { opacity: 0 };

export function PullRequestNode({ data }: NodeProps<PullRequestFlowNode>) {
  const pullRequest = data.pullRequest;
  const reviewers = reviewerGroups(pullRequest).flatMap((group) =>
    group.users.map((user) => ({ user, label: group.label, color: group.color, Icon: group.icon })),
  );

  return (
    <>
      <Handle type="target" position={Position.Top} isConnectable={false} style={handleStyle} />
      <Card
        variant="outlined"
        onClick={() => {
          void openUrl(pullRequest.url);
        }}
        sx={{ width: PR_NODE_WIDTH, cursor: "pointer" }}
      >
        <CardContent sx={{ py: 1.25, px: `${PR_NODE_PADDING_X}px`, "&:last-child": { pb: 1.25 } }}>
          <Stack spacing={0.75}>
            <Typography
              component="h6"
              title={pullRequest.title}
              sx={{
                m: 0,
                color: "primary.main",
                fontSize: "0.75rem",
                fontWeight: 700,
                display: "-webkit-box",
                overflow: "hidden",
                WebkitBoxOrient: "vertical",
                WebkitLineClamp: 3,
              }}
            >
              {pullRequest.title}
            </Typography>
            <Stack direction="row" spacing={0.75} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
              <Typography variant="caption" color="text.secondary">
                #{pullRequest.number}
              </Typography>
              {pullRequest.is_draft ? <Chip label="Draft" size="small" /> : null}
            </Stack>
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                noWrap
                sx={{ display: "block" }}
                title={`${pullRequest.head_ref_name} → ${pullRequest.base_ref_name}`}
              >
                {pullRequest.head_ref_name}
              </Typography>
            </Box>
            {reviewers.length > 0 ? (
              <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: `${REVIEWER_CHIP_GAP}px` }}>
                {reviewers.map((reviewer) => (
                  <Chip
                    key={`${reviewer.label}:${reviewer.user}`}
                    label={reviewer.user}
                    title={`${reviewer.label}: ${reviewer.user}`}
                    size="small"
                    color={reviewer.color}
                    variant="filled"
                    icon={<reviewer.Icon />}
                    sx={{ maxWidth: "100%" }}
                  />
                ))}
              </Box>
            ) : null}
          </Stack>
        </CardContent>
      </Card>
      <Handle type="source" position={Position.Bottom} isConnectable={false} style={handleStyle} />
    </>
  );
}
