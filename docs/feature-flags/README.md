# Feature flags

- [Flag implementation and targeting rules](../../react-practice/src/featureFlags.js)
- [Dashboard controls and event log UI](../../react-practice/src/FeatureManagementPanel.js)
- [Experiment setup and event log format](experiment-log.md)
- [Example configuration](../../react-practice/.env.example)
- [All-flags-off rollback configuration](../../react-practice/.env.rollback.example)
- [Canary deployment and health-check rollback workflow](../../.github/workflows/feature-flag-canary.yml)
- [Canary configuration preparation](../../react-practice/scripts/prepare-canary-config.cjs)

Rollout cohorts use stable user IDs and support 1%, 10%, 50%, and 100% stages. The manual workflow uses the last published `feature-flags.json` as its rollback point; a failed health check restores and verifies that previous configuration. Its simulated failure input exercises this path without requiring an actual outage.

The dashboard's experiment event log is stored locally in the user's browser and can be exported as JSON. It is not a centrally collected dataset.
