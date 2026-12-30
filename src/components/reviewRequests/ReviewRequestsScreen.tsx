import { useMemo } from "react";
import {
  Box,
  Checkbox,
  FormControl,
  InputLabel,
  ListItemText,
  MenuItem,
  Select,
  Typography,
} from "@mui/material";
import type { PullRequest, ReviewTargets } from "../../lib/backend";
import {
  filterByReviewTargets,
  reviewTargetOptions,
  type ReviewTargetOption,
} from "../../lib/reviewTargets";
import { RepositoryBrowserScreen } from "../chains/RepositoryBrowserScreen";

const SELECT_LABEL_ID = "review-target-select-label";

type ReviewRequestsScreenProps = {
  pullRequests: PullRequest[];
  reviewTargets: ReviewTargets | null;
  excludedTargetIds: ReadonlySet<string>;
  onSelectedTargetIdsChange: (optionIds: readonly string[], selectedIds: readonly string[]) => void;
  loading: boolean;
  error: string;
  settled: boolean;
};

export function ReviewRequestsScreen({
  pullRequests,
  reviewTargets,
  excludedTargetIds,
  onSelectedTargetIdsChange,
  loading,
  error,
  settled,
}: ReviewRequestsScreenProps) {
  const options = useMemo(
    () => (reviewTargets !== null ? reviewTargetOptions(reviewTargets, pullRequests) : []),
    [reviewTargets, pullRequests],
  );
  const selectedIds = options.filter((option) => !excludedTargetIds.has(option.id)).map((option) => option.id);
  const noneSelected = options.length > 0 && selectedIds.length === 0;
  const filteredPullRequests = useMemo(() => {
    if (reviewTargets === null) {
      return pullRequests;
    }
    return filterByReviewTargets(pullRequests, reviewTargets, excludedTargetIds);
  }, [pullRequests, reviewTargets, excludedTargetIds]);

  return (
    <RepositoryBrowserScreen
      pullRequests={noneSelected ? [] : filteredPullRequests}
      loading={loading}
      error={error}
      settled={settled}
      emptyMainMessage={noneSelected ? "表示する宛先を1つ以上選択してください" : undefined}
      hideEmptyList={noneSelected}
      drawerHeader={
        reviewTargets !== null && options.length > 0 ? (
          <ReviewTargetSelect
            options={options}
            selectedIds={selectedIds}
            teamsAvailable={reviewTargets.teams_available}
            onChange={(nextSelectedIds) => {
              onSelectedTargetIdsChange(
                options.map((option) => option.id),
                nextSelectedIds,
              );
            }}
          />
        ) : null
      }
    />
  );
}

function ReviewTargetSelect({
  options,
  selectedIds,
  teamsAvailable,
  onChange,
}: {
  options: ReviewTargetOption[];
  selectedIds: string[];
  teamsAvailable: boolean;
  onChange: (selectedIds: string[]) => void;
}) {
  const labels = new Map(options.map((option) => [option.id, option.label]));

  return (
    <Box sx={{ px: 1.5, pt: 1.5, pb: 1 }}>
      <FormControl size="small" fullWidth>
        <InputLabel id={SELECT_LABEL_ID}>表示する宛先</InputLabel>
        <Select
          multiple
          labelId={SELECT_LABEL_ID}
          label="表示する宛先"
          value={selectedIds}
          onChange={(event) => {
            const value = event.target.value;
            onChange(typeof value === "string" ? value.split(",") : value);
          }}
          renderValue={(selected) => selected.map((id) => labels.get(id) ?? id).join("、")}
          sx={{
            "& .MuiSelect-select": {
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            },
          }}
        >
          {options.map((option) => (
            <MenuItem key={option.id} value={option.id}>
              <Checkbox checked={selectedIds.includes(option.id)} />
              <ListItemText primary={`${option.label}（${option.count}）`} />
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {teamsAvailable ? null : (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
          所属チームを取得できませんでした。チーム宛の依頼は「その他」に含まれます。
        </Typography>
      )}
    </Box>
  );
}
