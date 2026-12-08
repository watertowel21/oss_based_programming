# Pulseboard dashboard

Pulseboard is a Create React App frontend that reads GitHub repository metadata, issues, pull requests, commits, and deployments to calculate delivery metrics. The live site is published with GitHub Pages; local development runs with `npm start`.

## Feature flags and experiment

The dashboard includes three flags: `delivery-insights`, `activity-export`, and `compact-metrics`. Each flag can be configured at build time with `REACT_APP_FEATURE_FLAGS` JSON, including `enabled`, `environments`, `users`, and `rolloutPercent`. The current build environment comes from `REACT_APP_FEATURE_ENV` (or `NODE_ENV`). A stable anonymous browser ID is used by default; `REACT_APP_FEATURE_USER` can seed a local test identity. The UI also allows local username targeting and temporary flag overrides, but those switches cannot bypass environment/user/cohort targeting.

The `delivery-summary-layout` A/B experiment deterministically assigns users to the `control` or `treatment` variant. Exposure and interaction events are kept in browser local storage and can be exported from the dashboard. This frontend does not send experiment events to an analytics backend.

Feature flags also support 1%, 10%, 50%, and 100% rollout stages, enforced in that order. Each browser receives a stable local ID unless a GitHub username is entered; a deterministic flag/user hash keeps cohorts nested as rollout increases. Run the manually triggered [`feature-flag-canary.yml`](../.github/workflows/feature-flag-canary.yml) from `main` to deploy the next stage. It checks the live page, bundle, and published flag manifest, then restores the last known-good manifest on failure. Enable its simulated health-check failure input to verify the rollback scenario.

Copy `.env.example` to `.env.local` to configure the feature flags. The first Pages build uses `REACT_APP_FEATURE_FLAGS` as its initial configuration; later regular deployments preserve the published enabled state and rollout percentage while applying environment/user targeting rules from the variable. To disable every flag in production, set the Actions variable to the all-off JSON in `.env.rollback.example` and rerun the Pages deployment workflow. These `REACT_APP_*` values are public build-time configuration; never put secrets in them.

See the [flag and experiment documentation](../docs/feature-flags/README.md), [experiment log format](../docs/feature-flags/experiment-log.md), and [repository-level setup instructions](../README.md).

## Development and verification

```bash
npm install
npm start
npm run lint
npm test -- --watchAll=false
npm run build
```
