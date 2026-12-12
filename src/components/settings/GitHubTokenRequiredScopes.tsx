import { Alert, Box } from "@mui/material"

const GitHubTokenRequiredScopes = () => {
    return (
        <Alert severity="info" icon={false} sx={{ mt: 1 }}>
            <Box sx={{ fontSize: 12 }}>
                <strong>Classic Token</strong>の場合、repo, repo:org（Organization の場合のみ）のスコープが必要です。<br />
                <strong>Fine-grained Token</strong>の場合、Repository permissions の Pull Requests: Read-only, Metadata: Read-only, Organization permissions の Members: Read-only（Organization の場合のみ） のスコープが必要です
            </Box>
        </Alert>
    )
}

export default GitHubTokenRequiredScopes;