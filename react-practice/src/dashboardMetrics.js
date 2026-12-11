const WINDOW_DAYS = 30;

const average = (values) => values.length
  ? values.reduce((sum, value) => sum + value, 0) / values.length
  : null;

export const formatDuration = (hours) => {
  if (hours === null || hours === undefined) return '—';
  if (hours < 24) return `${hours.toFixed(1)}h`;
  return `${(hours / 24).toFixed(1)}d`;
};

export function buildDashboardMetrics({ pullRequests, issues, commits, deployments }, now = Date.now()) {
  const since = now - WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const merged = pullRequests.filter((pull) => pull.merged_at && new Date(pull.merged_at).getTime() >= since);
  const closedIssues = issues.filter((issue) => !issue.pull_request && issue.closed_at);
  const recentDeployments = deployments.filter((deployment) => new Date(deployment.created_at).getTime() >= since);
  const leadTimes = merged.map((pull) => (new Date(pull.merged_at) - new Date(pull.created_at)) / 3600000);
  const issueCycleTimes = closedIssues
    .filter((issue) => new Date(issue.closed_at).getTime() >= since)
    .map((issue) => (new Date(issue.closed_at) - new Date(issue.created_at)) / 3600000);
  const recentCommits = commits.filter((commit) => new Date(commit.commit.author.date).getTime() >= since);
  const recentPulls = pullRequests.filter((pull) => new Date(pull.updated_at).getTime() >= since);
  const recentIssues = issues.filter((issue) => new Date(issue.updated_at).getTime() >= since && !issue.pull_request);

  return {
    leadTime: average(leadTimes),
    cycleTime: average(issueCycleTimes),
    deploymentFrequency: recentDeployments.length / WINDOW_DAYS,
    mergedPullRequests: merged.length,
    recentDeployments: recentDeployments.length,
    openIssues: issues.filter((issue) => issue.state === 'open' && !issue.pull_request).length,
    activity: [
      { label: 'Commits', value: recentCommits.length, color: '#7c5cff' },
      { label: 'Pull requests', value: recentPulls.length, color: '#16c79a' },
      { label: 'Issues', value: recentIssues.length, color: '#f4b740' },
      { label: 'Deployments', value: recentDeployments.length, color: '#ff6b81' },
    ],
  };
}
