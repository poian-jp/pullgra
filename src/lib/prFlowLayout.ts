import { Graph, layout } from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";
import type { PullRequest } from "./backend";
import { branchKey, prKey, type RepoFlow } from "./prChains";
import { reviewerGroups } from "./reviewerGroups";

export const PR_NODE_WIDTH = 260;
export const PR_NODE_HEIGHT = 130;
export const BRANCH_NODE_WIDTH = 160;
export const BRANCH_NODE_HEIGHT = 48;

// PullRequestNode の描画とノードの高さの見積もりで共有する寸法（px）
export const PR_NODE_PADDING_X = 12;
export const PR_NODE_BORDER_WIDTH = 1;
export const REVIEWER_CHIP_GAP = 6;
const REVIEWER_CHIP_HEIGHT = 24;

// レビュアーのチップの幅の見積もり（small Chip + アイコン）
const PR_NODE_INNER_WIDTH = PR_NODE_WIDTH - PR_NODE_PADDING_X * 2 - PR_NODE_BORDER_WIDTH * 2;
const REVIEWER_CHIP_BASE_WIDTH = 36;
const REVIEWER_CHIP_CHAR_WIDTH = 8;
const REVIEWER_CHIP_ROW_HEIGHT = REVIEWER_CHIP_HEIGHT + REVIEWER_CHIP_GAP;

export type PullRequestNodeData = {
  pullRequest: PullRequest;
};

// レビュアーのチップを内側の幅に詰めて並べたときの行数から、ノードの高さを見積もる。
// 見積もりはノードの配置間隔にだけ使い、カードの高さは固定しない。
export function estimatePullRequestNodeHeight(pr: PullRequest): number {
  const users = reviewerGroups(pr).flatMap((group) => group.users);
  if (users.length === 0) {
    return PR_NODE_HEIGHT;
  }

  let rows = 1;
  let lineWidth = 0;
  for (const user of users) {
    const chipWidth = Math.min(
      PR_NODE_INNER_WIDTH,
      REVIEWER_CHIP_BASE_WIDTH + user.length * REVIEWER_CHIP_CHAR_WIDTH,
    );
    const nextWidth = lineWidth === 0 ? chipWidth : lineWidth + REVIEWER_CHIP_GAP + chipWidth;
    if (nextWidth > PR_NODE_INNER_WIDTH) {
      rows += 1;
      lineWidth = chipWidth;
    } else {
      lineWidth = nextWidth;
    }
  }

  return PR_NODE_HEIGHT + rows * REVIEWER_CHIP_ROW_HEIGHT;
}

export type BranchNodeData = {
  refName: string;
};

export type PullRequestFlowNode = Node<PullRequestNodeData, "pullRequest">;
export type BranchFlowNode = Node<BranchNodeData, "branch">;
export type ChainFlowNode = PullRequestFlowNode | BranchFlowNode;

export type FlowLayout = {
  nodes: ChainFlowNode[];
  edges: Edge[];
  height: number;
};

export function repoToFlow(flow: RepoFlow): FlowLayout {
  const g = new Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "TB", nodesep: 40, ranksep: 80 });

  const prHeights = new Map(
    flow.pullRequests.map((pr) => [prKey(pr), estimatePullRequestNodeHeight(pr)]),
  );

  for (const pr of flow.pullRequests) {
    const id = prKey(pr);
    g.setNode(id, { width: PR_NODE_WIDTH, height: prHeights.get(id) ?? PR_NODE_HEIGHT });
  }
  for (const refName of flow.branchRefs) {
    g.setNode(branchKey(flow.repository, refName), {
      width: BRANCH_NODE_WIDTH,
      height: BRANCH_NODE_HEIGHT,
    });
  }
  for (const link of flow.edges) {
    g.setEdge(link.source, link.target);
  }

  layout(g);

  const nodes: ChainFlowNode[] = [
    ...flow.pullRequests.map((pr) => {
      const id = prKey(pr);
      const positioned = g.node(id);
      const height = prHeights.get(id) ?? PR_NODE_HEIGHT;
      return {
        id,
        type: "pullRequest" as const,
        position: {
          x: positioned.x - PR_NODE_WIDTH / 2,
          y: positioned.y - height / 2,
        },
        data: { pullRequest: pr },
        draggable: false,
        connectable: false,
      };
    }),
    ...flow.branchRefs.map((refName) => {
      const id = branchKey(flow.repository, refName);
      const positioned = g.node(id);
      return {
        id,
        type: "branch" as const,
        position: {
          x: positioned.x - BRANCH_NODE_WIDTH / 2,
          y: positioned.y - BRANCH_NODE_HEIGHT / 2,
        },
        data: { refName },
        draggable: false,
        connectable: false,
      };
    }),
  ];

  const edges: Edge[] = flow.edges.map((link) => ({
    id: `${link.source}->${link.target}`,
    source: link.source,
    target: link.target,
  }));

  const graph = g.graph();
  const height = Math.max(360, (graph.height ?? PR_NODE_HEIGHT) + 48);

  return { nodes, edges, height };
}
