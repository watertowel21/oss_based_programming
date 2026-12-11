import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

const ageHours = (hours) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

function makeFixture({
  mergedPullRequest = true,
  closedIssue = true,
  deploymentCount = 2,
  commitCount = 2,
  openIssueCount = 1,
} = {}) {
  return {
    repo: {
      owner: { avatar_url: null },
      description: 'Demo repository',
      html_url: 'https://github.com/octo/demo',
    },
    pullRequests: mergedPullRequest ? [{
      created_at: ageHours(3),
      merged_at: ageHours(1),
      updated_at: ageHours(1),
    }, {
      created_at: ageHours(800),
      merged_at: ageHours(790),
      updated_at: ageHours(790),
    }] : [],
    issues: [
      ...Array.from({ length: openIssueCount }, (_, index) => ({
        number: index + 1,
        state: 'open',
        updated_at: ageHours(1),
      })),
      ...(closedIssue ? [{
        state: 'closed',
        created_at: ageHours(26),
        closed_at: ageHours(2),
        updated_at: ageHours(2),
      }, {
        state: 'closed',
        created_at: ageHours(900),
        closed_at: ageHours(890),
        updated_at: ageHours(890),
      }] : []),
      {
        state: 'open',
        updated_at: ageHours(1),
        pull_request: { url: 'https://api.github.com/repos/octo/demo/pulls/99' },
      },
    ],
    commits: [
      ...Array.from({ length: commitCount }, () => ({
        commit: { author: { date: ageHours(1) } },
      })),
      { commit: { author: { date: ageHours(900) } } },
    ],
    deployments: [
      ...Array.from({ length: deploymentCount }, () => ({
        created_at: ageHours(1),
      })),
      { created_at: ageHours(900) },
    ],
  };
}

function mockGitHubApi(fixture = makeFixture()) {
  global.fetch = jest.fn(async (requestUrl) => {
    const url = new URL(requestUrl);
    const endpoint = url.pathname.replace(/^\/repos\/[^/]+\/[^/]+/, '');
    const body = {
      '': { ...fixture.repo, full_name: url.pathname.replace(/^\/repos\//, ''), html_url: `https://github.com${url.pathname.replace(/^\/repos/, '')}` },
      '/pulls': fixture.pullRequests,
      '/issues': fixture.issues,
      '/commits': fixture.commits,
      '/deployments': fixture.deployments,
    }[endpoint];

    return { ok: true, json: async () => body };
  });
  return global.fetch;
}

function metricValue(label, value) {
  return within(screen.getByRole('article', { name: label })).getByText(value);
}

describe('dashboard core behaviors', () => {
  test('loads and displays delivery metrics while excluding pull requests from issue counts', async () => {
    mockGitHubApi();
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'watertowel21/oss_based_programming' })).toBeInTheDocument();
    expect(screen.getByText('0.07/day')).toBeInTheDocument();
    expect(screen.getByText('2 deployments · 30 days')).toBeInTheDocument();
    expect(screen.getByText('1 PRs merged · 30 days')).toBeInTheDocument();
    expect(metricValue('Lead time for changes', '2.0h')).toBeInTheDocument();
    expect(metricValue('Issue cycle time', '1.0d')).toBeInTheDocument();
    expect(metricValue('Deployment frequency', '0.07/day')).toBeInTheDocument();
    expect(metricValue('Open issues', '1')).toBeInTheDocument();
    expect(screen.getByText('Deployments are being recorded for this repository.')).toBeInTheDocument();
    expect(screen.getByText('Open issue volume is within a manageable range.')).toBeInTheDocument();
  });

  test('normalizes a GitHub URL before refreshing the selected repository', async () => {
    const user = userEvent.setup();
    const fetchMock = mockGitHubApi();
    render(<App />);
    await screen.findByRole('heading', { name: 'watertowel21/oss_based_programming' });
    const requestsBeforeSubmit = fetchMock.mock.calls.length;

    await user.clear(screen.getByLabelText('Repository'));
    await user.type(screen.getByLabelText('Repository'), 'https://github.com/acme/platform/');
    expect(fetchMock).toHaveBeenCalledTimes(requestsBeforeSubmit);
    await user.click(screen.getByRole('button', { name: 'Refresh data' }));

    expect(await screen.findByRole('heading', { name: 'acme/platform' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.github.com/repos/acme/platform',
      expect.objectContaining({ headers: expect.objectContaining({ Accept: 'application/vnd.github+json' }) }),
    );
  });

  test('shows a validation error and skips requests for invalid repository input', async () => {
    const user = userEvent.setup();
    const fetchMock = mockGitHubApi();
    render(<App />);
    await screen.findByRole('heading', { name: 'watertowel21/oss_based_programming' });
    const requestsBeforeSubmit = fetchMock.mock.calls.length;

    await user.clear(screen.getByLabelText('Repository'));
    await user.type(screen.getByLabelText('Repository'), 'not-a-repository');
    await user.click(screen.getByRole('button', { name: 'Refresh data' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a repository in the owner/name format.');
    expect(fetchMock).toHaveBeenCalledTimes(requestsBeforeSubmit);
  });

  test('reports GitHub rate-limit errors with recovery guidance', async () => {
    const fetchMock = mockGitHubApi();
    fetchMock.mockImplementationOnce(async () => ({ ok: false, status: 403 }));
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('GitHub rate limit reached. Add a token and try again.');
  });

  test('reports non-rate-limit API failures with the response status', async () => {
    const fetchMock = mockGitHubApi();
    fetchMock.mockImplementationOnce(async () => ({ ok: false, status: 404 }));
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('GitHub returned 404. Check the repository name.');
  });

  test('sends the configured GitHub token with API requests', async () => {
    const originalToken = process.env.REACT_APP_GITHUB_TOKEN;
    try {
      process.env.REACT_APP_GITHUB_TOKEN = 'test-token';
      const fetchMock = mockGitHubApi();
      render(<App />);

      await screen.findByRole('heading', { name: 'watertowel21/oss_based_programming' });
      expect(fetchMock).toHaveBeenCalledWith(
        'https://api.github.com/repos/watertowel21/oss_based_programming',
        expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer test-token' }) }),
      );
    } finally {
      if (originalToken === undefined) {
        delete process.env.REACT_APP_GITHUB_TOKEN;
      } else {
        process.env.REACT_APP_GITHUB_TOKEN = originalToken;
      }
    }
  });

  test('handles repositories with no activity and explains missing baselines', async () => {
    mockGitHubApi(makeFixture({
      mergedPullRequest: false,
      closedIssue: false,
      deploymentCount: 0,
      commitCount: 0,
      openIssueCount: 0,
    }));
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'watertowel21/oss_based_programming' })).toBeInTheDocument();
    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.getByText('0.00/day')).toBeInTheDocument();
    expect(screen.getByText('Merge more pull requests to establish a lead-time baseline.')).toBeInTheDocument();
    expect(screen.getByText('No deployments found. Connect your deployment workflow to track frequency.')).toBeInTheDocument();
    expect(screen.getByText('Open issue volume is within a manageable range.')).toBeInTheDocument();
  });

  test('shows backlog guidance when open issues exceed ten', async () => {
    mockGitHubApi(makeFixture({ openIssueCount: 11 }));
    render(<App />);

    expect(await screen.findByText('Open issues are high; consider a backlog refinement session.')).toBeInTheDocument();
    expect(screen.getByText('Keep pull requests small to protect your lead-time baseline.')).toBeInTheDocument();
  });
});
