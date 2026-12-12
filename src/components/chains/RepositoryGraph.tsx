import { Box } from "@mui/material";
import {
  Background,
  BackgroundVariant,
  MarkerType,
  ReactFlow,
  type NodeTypes,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { RepoFlow } from "../../lib/prChains";
import { repoToFlow } from "../../lib/prFlowLayout";
import { BranchNode } from "./BranchNode";
import { PullRequestNode } from "./PullRequestNode";

const nodeTypes: NodeTypes = {
  pullRequest: PullRequestNode,
  branch: BranchNode,
};

const defaultEdgeOptions = {
  type: "smoothstep",
  markerEnd: {
    type: MarkerType.ArrowClosed,
    width: 20,
    height: 20,
  },
};

const fitViewOptions = { padding: 0.2, duration: 0 };

type RepositoryGraphProps = {
  flow: RepoFlow;
};

export function RepositoryGraph({ flow }: RepositoryGraphProps) {
  const { nodes, edges } = useMemo(() => repoToFlow(flow), [flow]);
  const containerRef = useRef<HTMLDivElement>(null);
  const [instance, setInstance] = useState<ReactFlowInstance | null>(null);

  useEffect(() => {
    const element = containerRef.current;
    if (!instance || !element) {
      return;
    }
    let frame = 0;
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        void instance.fitView(fitViewOptions);
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [instance, nodes, edges]);

  return (
    <Box
      ref={containerRef}
      sx={{
        width: "100%",
        height: "100%",
        "& .react-flow__node-pullRequest, & .react-flow__node-branch": {
          padding: 0,
          border: "none",
          borderRadius: 0,
          background: "transparent",
          boxShadow: "none",
        },
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        onInit={setInstance}
        fitView
        fitViewOptions={fitViewOptions}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable
        panOnDrag
        zoomOnScroll
        colorMode="light"
        style={{ width: "100%", height: "100%" }}
      >
        <Background variant={BackgroundVariant.Dots} gap={16} size={1} />
      </ReactFlow>
    </Box>
  );
}
