import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './App.css';
import { buildDashboardMetrics, formatDuration } from './dashboardMetrics';
import { normalizeRepository } from './repository';

const API_ROOT = 'https://api.github.com';

async function githubRequest(path, token) {
  const response = await fetch(`${API_ROOT}${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!response.ok) {
    const message = response.status === 403
      ? 'GitHub rate limit reached. Add a token and try again.'
      : `GitHub returned ${response.status}. Check the repository name.`;
    throw new Error(message);
  }
  return response.json();
}

export async function loadMetrics(repository, token = '') {
  const [repo, pullRequests, issues, commits, deployments] = await Promise.all([
    githubRequest(`/repos/${repository}`, token),
    githubRequest(`/repos/${repository}/pulls?state=all&sort=updated&direction=desc&per_page=100`, token),
    githubRequest(`/repos/${repository}/issues?state=all&sort=updated&direction=desc&per_page=100`, token),
    githubRequest(`/repos/${repository}/commits?per_page=100`, token),
    githubRequest(`/repos/${repository}/deployments?per_page=100`, token),
  ]);

  return {
    repo,
    metrics: buildDashboardMetrics({ pullRequests, issues, commits, deployments }),
  };
}

function MetricCard({ label, value, detail, tone }) {
  return (
    <article className={`metric-card ${tone || ''}`} aria-label={label}>
      <p>{label}</p>
      <strong>{value}</strong>
      <span>{detail}</span>
    </article>
  );
}

function ActivityChart({ values }) {
  const max = Math.max(...values.map((item) => item.value), 1);
  return (
    <div className="activity-chart" aria-label="Repository activity for the last 30 days">
      {values.map((item) => (
        <div className="bar-row" key={item.label}>
          <span className="bar-label">{item.label}</span>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${(item.value / max) * 100}%`, background: item.color }} />
          </div>
          <strong>{item.value}</strong>
        </div>
      ))}
    </div>
  );
}

function App() {
  const [repository, setRepository] = useState(process.env.REACT_APP_GITHUB_REPOSITORY || 'watertowel21/oss_based_programming');
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const initialLoadStarted = useRef(false);

  const refresh = useCallback(async () => {
    const name = normalizeRepository(repository);
    if (!name) {
      setError('Enter a repository in the owner/name format.');
      setStatus('error');
      return;
    }
    setStatus('loading');
    setError('');
    try {
      const result = await loadMetrics(name, process.env.REACT_APP_GITHUB_TOKEN);
      setData(result);
      setRepository(name);
      setLastUpdated(new Date());
      setStatus('success');
    } catch (requestError) {
      setError(requestError.message);
      setStatus('error');
    }
  }, [repository]);

  useEffect(() => {
    if (initialLoadStarted.current) return;
    initialLoadStarted.current = true;
    refresh();
  }, [refresh]);

  const updatedLabel = useMemo(() => lastUpdated
    ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : 'Not loaded yet', [lastUpdated]);

  return (
    <main className="dashboard-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">↗</div>
          <div><h1>Pulseboard</h1><span>Software delivery intelligence</span></div>
        </div>
        <div className="topbar-meta"><span className="live-dot" /> GitHub API <span className="separator">•</span> {updatedLabel}</div>
      </header>

      <section className="hero">
        <div>
          <p className="eyebrow">Team health overview</p>
          <h2>Ship with confidence.</h2>
          <p className="hero-copy">A clear view of your team&apos;s delivery flow, refreshed directly from GitHub.</p>
        </div>
        <form className="repo-form" onSubmit={(event) => { event.preventDefault(); refresh(); }}>
          <label htmlFor="repository">Repository</label>
          <div className="repo-input"><span>github.com/</span><input id="repository" value={repository} onChange={(event) => setRepository(event.target.value)} /></div>
          <button type="submit" disabled={status === 'loading'}>{status === 'loading' ? 'Loading…' : 'Refresh data'}</button>
        </form>
      </section>

      {status === 'error' && <div className="message error" role="alert">{error}</div>}
      {status === 'loading' && !data && <div className="message">Loading repository activity…</div>}
      {status !== 'loading' && !data && status !== 'error' && <div className="message">Enter a repository to get started.</div>}

      {data && (
        <>
          <section className="repo-summary">
            <img src={data.repo.owner.avatar_url} alt="" />
            <div><h3>{data.repo.full_name}</h3><p>{data.repo.description || 'No repository description provided.'}</p></div>
            <a href={data.repo.html_url} target="_blank" rel="noreferrer">View on GitHub ↗</a>
          </section>
          <section className="metric-grid">
            <MetricCard label="Lead time for changes" value={formatDuration(data.metrics.leadTime)} detail="PR opened → merged · 30 days" tone="purple" />
            <MetricCard label="Issue cycle time" value={formatDuration(data.metrics.cycleTime)} detail="Opened → closed · 30 days" tone="green" />
            <MetricCard label="Deployment frequency" value={`${data.metrics.deploymentFrequency.toFixed(2)}/day`} detail={`${data.metrics.recentDeployments} deployments · 30 days`} tone="yellow" />
            <MetricCard label="Open issues" value={data.metrics.openIssues} detail={`${data.metrics.mergedPullRequests} PRs merged · 30 days`} tone="pink" />
          </section>
          <section className="content-grid">
            <article className="panel activity-panel">
              <div className="panel-heading"><div><p className="eyebrow">Delivery signals</p><h3>Repository activity</h3></div><span className="period">Last 30 days</span></div>
              <ActivityChart values={data.metrics.activity} />
              <div className="chart-note"><span className="legend-dot" /> Activity is calculated from the latest 100 GitHub events per resource.</div>
            </article>
            <article className="panel decision-panel">
              <div className="panel-heading"><div><p className="eyebrow">Team decision support</p><h3>What to watch</h3></div></div>
              <div className="decision"><span className="decision-icon purple">↗</span><div><strong>Flow efficiency</strong><p>{data.metrics.leadTime === null ? 'Merge more pull requests to establish a lead-time baseline.' : 'Keep pull requests small to protect your lead-time baseline.'}</p></div></div>
              <div className="decision"><span className="decision-icon green">✓</span><div><strong>Delivery cadence</strong><p>{data.metrics.recentDeployments ? 'Deployments are being recorded for this repository.' : 'No deployments found. Connect your deployment workflow to track frequency.'}</p></div></div>
              <div className="decision"><span className="decision-icon yellow">!</span><div><strong>Backlog health</strong><p>{data.metrics.openIssues > 10 ? 'Open issues are high; consider a backlog refinement session.' : 'Open issue volume is within a manageable range.'}</p></div></div>
            </article>
          </section>
        </>
      )}
      <footer><span>Pulseboard</span> · GitHub-powered delivery metrics · Window: 30 days</footer>
    </main>
  );
}

export default App;
