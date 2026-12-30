import type { PullRequest } from "../../lib/backend";
import { RepositoryBrowserScreen } from "../chains/RepositoryBrowserScreen";

type MyRequestsScreenProps = {
  pullRequests: PullRequest[];
  loading: boolean;
  error: string;
  settled: boolean;
};

export function MyRequestsScreen({ pullRequests, loading, error, settled }: MyRequestsScreenProps) {
  return (
    <RepositoryBrowserScreen
      pullRequests={pullRequests}
      loading={loading}
      error={error}
      settled={settled}
    />
  );
}
