import { buildDashboardMetrics } from './dashboardMetrics';

const NOW = Date.parse('2026-11-15T12:00:00.000Z');
const hoursAgo = (hours) => new Date(NOW - hours * 60 * 60 * 1000).toISOString();
const daysAgo = (days) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();
const emptyInputs = { pullRequests: [], issues: [], commits: [], deployments: [] };

describe('buildDashboardMetrics', () => {
  test('calculates average lead time for recently merged pull requests only', () => {
    const metrics = buildDashboardMetrics({
      ...emptyInputs,
      pullRequests: [
        { created_at: hoursAgo(30), merged_at: hoursAgo(6) },
        { created_at: hoursAgo(20), merged_at: hoursAgo(8) },
        { created_at: daysAgo(40), merged_at: daysAgo(39) },
        { created_at: hoursAgo(12), merged_at: null },
      ],
    }, NOW);

    expect(metrics.leadTime).toBe(18);
    expect(metrics.mergedPullRequests).toBe(2);
  });

  test('calculates issue cycle time without including pull requests', () => {
    const metrics = buildDashboardMetrics({
      ...emptyInputs,
      issues: [
        { created_at: hoursAgo(30), closed_at: hoursAgo(6) },
        {
          created_at: hoursAgo(50),
          closed_at: hoursAgo(10),
          pull_request: { url: 'https://api.github.com/repos/octo/demo/pulls/4' },
        },
        { created_at: daysAgo(40), closed_at: daysAgo(39) },
      ],
    }, NOW);

    expect(metrics.cycleTime).toBe(24);
  });

  test('counts recent deployments and calculates daily deployment frequency', () => {
    const metrics = buildDashboardMetrics({
      ...emptyInputs,
      deployments: [
        { created_at: hoursAgo(1) },
        { created_at: daysAgo(29) },
        { created_at: daysAgo(31) },
      ],
    }, NOW);

    expect(metrics.recentDeployments).toBe(2);
    expect(metrics.deploymentFrequency).toBe(2 / 30);
  });

  test('counts open issues but excludes pull requests from the issues endpoint', () => {
    const metrics = buildDashboardMetrics({
      ...emptyInputs,
      issues: [
        { state: 'open', updated_at: hoursAgo(1) },
        { state: 'closed', updated_at: hoursAgo(1), closed_at: hoursAgo(1) },
        {
          state: 'open',
          updated_at: hoursAgo(1),
          pull_request: { url: 'https://api.github.com/repos/octo/demo/pulls/5' },
        },
      ],
    }, NOW);

    expect(metrics.openIssues).toBe(1);
    expect(metrics.activity.find((item) => item.label === 'Issues').value).toBe(2);
  });

  test('summarizes recent commits, pull requests, issues, and deployments', () => {
    const metrics = buildDashboardMetrics({
      pullRequests: [
        { updated_at: hoursAgo(1), merged_at: null },
        { updated_at: daysAgo(31), merged_at: null },
      ],
      issues: [
        { updated_at: hoursAgo(1), state: 'open' },
        {
          updated_at: hoursAgo(1),
          state: 'open',
          pull_request: { url: 'https://api.github.com/repos/octo/demo/pulls/6' },
        },
      ],
      commits: [
        { commit: { author: { date: hoursAgo(1) } } },
        { commit: { author: { date: daysAgo(31) } } },
      ],
      deployments: [
        { created_at: hoursAgo(1) },
        { created_at: daysAgo(31) },
      ],
    }, NOW);

    expect(metrics.activity.map(({ label, value }) => [label, value])).toEqual([
      ['Commits', 1],
      ['Pull requests', 1],
      ['Issues', 1],
      ['Deployments', 1],
    ]);
  });

  test('returns null baselines when no pull requests or closed issues exist', () => {
    const metrics = buildDashboardMetrics(emptyInputs, NOW);

    expect(metrics.leadTime).toBeNull();
    expect(metrics.cycleTime).toBeNull();
  });
});
