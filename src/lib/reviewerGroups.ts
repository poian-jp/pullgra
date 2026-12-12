import { Chat, Feedback, Pending, ThumbUpAlt } from "@mui/icons-material";
import type { SvgIconComponent } from "@mui/icons-material";
import type { PullRequest } from "./backend";

export type ReviewerGroup = {
  label: string;
  users: string[];
  color: "success" | "info" | "warning" | "default";
  icon: SvgIconComponent;
};

export function reviewerGroups(pullRequest: PullRequest): ReviewerGroup[] {
  return [
    { label: "Approve", users: pullRequest.approvers, color: "success", icon: ThumbUpAlt },
    { label: "Comment", users: pullRequest.commenters, color: "info", icon: Chat },
    { label: "Changes requested", users: pullRequest.changes_requested, color: "warning", icon: Feedback },
    { label: "Waiting", users: pullRequest.waiting_reviewers, color: "default", icon: Pending },
  ];
}
