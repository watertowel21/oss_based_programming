import './FeatureManagementPanel.css';

function downloadEvents(events) {
  const file = new Blob([JSON.stringify(events, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pulseboard-experiment-events.json';
  link.click();
  URL.revokeObjectURL(url);
}

function FeatureManagementPanel({
  environment,
  targetUser,
  onTargetUserChange,
  identityWarning,
  flags,
  onToggleFlag,
  configurationError,
  variant,
  events,
  eventError,
  onRecordInteraction,
  onClearEvents,
}) {
  return (
    <section className="feature-lab panel" aria-labelledby="feature-lab-heading">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Progressive delivery</p>
          <h3 id="feature-lab-heading">Feature flags &amp; experiment</h3>
        </div>
        <span className="period">{environment}</span>
      </div>

      <div className="feature-context">
        <label htmlFor="feature-target-user">Target user ID or GitHub username</label>
        <input
          id="feature-target-user"
          value={targetUser}
          onChange={(event) => onTargetUserChange(event.target.value)}
          placeholder="browser ID"
        />
        <p>Used for targeting and stable cohort assignment; this is not an authenticated identity.</p>
      </div>
      {identityWarning && <p className="feature-error" role="status">{identityWarning}</p>}

      {configurationError && <p className="feature-error" role="alert">{configurationError}</p>}

      <div className="flag-list" aria-label="Feature flags">
        {flags.map((flag) => (
          <div className="flag-row" key={flag.key}>
            <div className="flag-copy">
              <strong>{flag.label}</strong>
              <span>{flag.description}</span>
              <small>
                {`${flag.targeted ? 'Included' : 'Not included'} · ${flag.rolloutPercent}% rollout · bucket ${flag.rolloutBucket + 1}/100 · ${flag.environments.length ? flag.environments.join(', ') : 'all environments'} · ${flag.users.length ? `users: ${flag.users.join(', ')}` : 'all users'}`}
              </small>
            </div>
            <label className="flag-toggle">
              <span className="sr-only">{flag.label}</span>
              <input
                type="checkbox"
                aria-label={flag.label}
                checked={flag.enabled}
                disabled={!flag.targeted || Boolean(configurationError)}
                onChange={(event) => onToggleFlag(flag.key, event.target.checked)}
              />
              <span>{flag.enabled ? 'On' : 'Off'}</span>
            </label>
          </div>
        ))}
      </div>

      <div className={`experiment-card variant-${variant}`}>
        <div>
          <p className="eyebrow">A/B test · {variant}</p>
          <strong>{variant === 'control' ? 'Standard delivery summary' : 'Highlighted delivery summary'}</strong>
          <p>
            Assignment is deterministic for this username. The treatment highlights the lead-time
            card; both variants use a 50/50 hash allocation.
          </p>
        </div>
        <button type="button" onClick={onRecordInteraction}>Record experiment interaction</button>
      </div>

      <div className="experiment-log">
        <div className="experiment-log-heading">
          <div>
            <strong>Experiment event log</strong>
            <span>{events.length} events · saved in this browser</span>
          </div>
          <div className="log-actions">
            <button type="button" onClick={() => downloadEvents(events)} disabled={!events.length}>Download JSON</button>
            <button type="button" onClick={onClearEvents} disabled={!events.length && !eventError}>Clear log</button>
          </div>
        </div>
        {eventError && <p className="feature-error" role="alert">{eventError}</p>}
        {events.length ? (
          <ol className="event-list">
            {events.slice(-5).reverse().map((event) => (
              <li key={event.id}>
                <span>{event.event}</span>
                <span>{event.user} · {event.variant}</span>
                <time dateTime={event.occurredAt}>{new Date(event.occurredAt).toLocaleString()}</time>
              </li>
            ))}
          </ol>
        ) : <p className="empty-events">Experiment exposure and interactions will appear here.</p>}
      </div>
    </section>
  );
}

export default FeatureManagementPanel;
