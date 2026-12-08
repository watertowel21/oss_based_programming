const {
  createCanaryConfigs,
  normalizeFeatureConfig,
  rolloutStages,
  selectFeatureConfig,
} = require('../scripts/feature-config.cjs');

test('prepares 1%, 10%, 50%, and 100% rollout configs while preserving the previous stage', () => {
  let currentConfig = '{}';
  let previousPercent = 100;

  rolloutStages.forEach((stage) => {
    const { previous, canary } = createCanaryConfigs(
      currentConfig,
      'activity-export',
      stage,
    );

    expect(previous['activity-export'].rolloutPercent).toBe(previousPercent);
    expect(canary['activity-export']).toMatchObject({
      enabled: true,
      rolloutPercent: stage,
    });
    expect(canary['delivery-insights']).toEqual(previous['delivery-insights']);

    currentConfig = JSON.stringify(canary);
    previousPercent = stage;
  });
});

test('reconstructs the last known-good config for an automatic rollback', () => {
  const baseline = normalizeFeatureConfig(JSON.stringify({
    'activity-export': {
      enabled: true,
      rolloutPercent: 10,
      users: ['team-member'],
    },
  }));
  const { previous, canary } = createCanaryConfigs(
    JSON.stringify(baseline),
    'activity-export',
    50,
  );
  const restored = normalizeFeatureConfig(JSON.stringify(previous));

  expect(canary['activity-export'].rolloutPercent).toBe(50);
  expect(restored).toEqual(baseline);
});

test('preserves the published canary state during regular rebuilds', () => {
  const published = JSON.stringify({
    'activity-export': { enabled: true, rolloutPercent: 10, users: ['old-user'] },
  });
  const initialConfig = JSON.stringify({
    'activity-export': {
      enabled: false,
      rolloutPercent: 100,
      users: ['new-user'],
      environments: ['production'],
    },
  });

  expect(selectFeatureConfig(published, initialConfig)['activity-export']).toMatchObject({
    enabled: true,
    rolloutPercent: 10,
    users: ['new-user'],
    environments: ['production'],
  });
  expect(selectFeatureConfig(null, initialConfig)['activity-export']).toMatchObject({
    enabled: false,
    rolloutPercent: 100,
  });

  const emergencyShutdown = JSON.stringify({
    'delivery-insights': { enabled: false, rolloutPercent: 0 },
    'activity-export': { enabled: false, rolloutPercent: 0 },
    'compact-metrics': { enabled: false, rolloutPercent: 0 },
  });
  expect(Object.values(selectFeatureConfig(published, emergencyShutdown))
    .every((flag) => !flag.enabled && flag.rolloutPercent === 0)).toBe(true);
});

test('rejects unsupported canary stages and malformed rollout config', () => {
  expect(() => createCanaryConfigs('{}', 'activity-export', 25))
    .toThrow('Canary rollout must use');
  expect(() => createCanaryConfigs('{}', 'activity-export', 10))
    .toThrow('next activity-export canary stage to be 1%');
  expect(() => createCanaryConfigs('{}', 'unknown-flag', 10))
    .toThrow('Unknown feature flag');
  expect(() => createCanaryConfigs(JSON.stringify({
    'activity-export': { enabled: true, rolloutPercent: 20 },
  }), 'activity-export', 50)).toThrow('unsupported current rollout percentage');
  expect(() => createCanaryConfigs(JSON.stringify({
    'activity-export': { enabled: true, rolloutPercent: 100 },
  }), 'activity-export', 100)).toThrow('already at 100%');
  expect(() => normalizeFeatureConfig(JSON.stringify({
    'delivery-insights': { rolloutPercent: -1 },
  }))).toThrow('integer from 0 to 100');
});
