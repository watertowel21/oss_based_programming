# Feature flag and experiment log

## Experiment

- Key: `delivery-summary-layout`
- Variants: `control` (standard metric cards) and `treatment` (lead-time card highlighted)
- Allocation: deterministic hash of experiment key and normalized target username, modulo two variants
- Assignment stability: the same username receives the same variant on each visit
- Event types: `exposure` when the dashboard is opened for an assignment, and `interaction` when the user records an interaction

## Captured event fields

Each browser event contains an event ID, experiment key, normalized username, assigned variant, event name, and ISO timestamp. Events are retained in that browser's local storage (up to 200) and can be downloaded from the dashboard as JSON. No experiment events are sent to GitHub or another analytics service.

The downloaded event file is the experiment run log. This repository page documents the experiment setup; it intentionally contains no fabricated outcome or conversion numbers.

## Rollback

The [canary workflow](../../.github/workflows/feature-flag-canary.yml) supports 1%, 10%, 50%, and 100% stages. It checks the live Pages HTML, JavaScript bundle, and published flag manifest after deployment. If a check fails, it rebuilds and deploys the previous `feature-flags.json`, verifies the restored site, then marks the run failed to make the rollback visible.

Use the all-flags-off configuration in [`react-practice/.env.rollback.example`](../../react-practice/.env.rollback.example) for an explicit emergency shutdown. The in-dashboard switches are temporary local overrides and cannot bypass environment, user, or percentage targeting rules.
