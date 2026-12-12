import { Card, CardContent, Typography } from "@mui/material";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import type { BranchFlowNode } from "../../lib/prFlowLayout";

const handleStyle = { opacity: 0 };

export function BranchNode({ data }: NodeProps<BranchFlowNode>) {
  return (
    <>
      <Handle type="target" position={Position.Top} isConnectable={false} style={handleStyle} />
      <Card variant="outlined" sx={{ width: 160, bgcolor: "action.hover" }}>
        <CardContent sx={{ py: 1, px: 1.5, "&:last-child": { pb: 1 } }}>
          <Typography variant="subtitle2" component="p" noWrap title={data.refName} align="center">
            <strong>{data.refName}</strong>
          </Typography>
        </CardContent>
      </Card>
    </>
  );
}
