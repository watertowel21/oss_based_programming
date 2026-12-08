import {
  assignExperimentVariant,
  clearExperimentEvents,
  DEFAULT_FEATURE_FLAGS,
  EXPERIMENT_KEY,
  getDefaultTargetUser,
  getRolloutBucket,
  parseFeatureFlagConfig,
  readExperimentEvents,
  recordExperimentEvent,
  resolveFeatureFlags,
} from './featureFlags';

afterEach(() => {
  clearExperimentEvents();
});

test('defines at least three delivery feature flags', () => {
  expect(DEFAULT_FEATURE_FLAGS.length).toBeGreaterThanOrEqual(3);
  expect(DEFAULT_FEATURE_FLAGS.every((flag) => flag.rolloutPercent === 100)).toBe(true);
});

test('targets flags by environment and user without allowing a local override to bypass targeting', () => {
  const definitions = parseFeatureFlagConfig(JSON.stringify({
    'delivery-insights': {
      enabled: true,
      environments: ['production'],
      users: ['@team-member'],
    },
  }));

  const flags = resolveFeatureFlags('production', 'team-member', {
    'delivery-insights': true,
  }, definitions);
  expect(flags.find((flag) => flag.key === 'delivery-insights')).toMatchObject({
    targeted: true,
    enabled: true,
  });

  const excludedUser = resolveFeatureFlags('production', 'someone-else', {
    'delivery-insights': true,
  }, definitions);
  expect(excludedUser.find((flag) => flag.key === 'delivery-insights')).toMatchObject({
    targeted: false,
    enabled: false,
  });

  const excludedEnvironment = resolveFeatureFlags('staging', 'team-member', {
    'delivery-insights': true,
  }, definitions);
  expect(excludedEnvironment.find((flag) => flag.key === 'delivery-insights')).toMatchObject({
    targeted: false,
    enabled: false,
  });
});

test('rejects invalid feature flag configuration rather than silently ignoring it', () => {
  expect(() => parseFeatureFlagConfig('{invalid json')).toThrow('valid JSON');
  expect(() => parseFeatureFlagConfig(JSON.stringify({ unknown: { enabled: true } })))
    .toThrow('Unknown feature flag');
  expect(() => parseFeatureFlagConfig(JSON.stringify({
    'delivery-insights': { rolloutPercent: 101 },
  }))).toThrow('integer from 0 to 100');
});

test('uses stable user buckets for nested percentage rollouts', () => {
  const bucket = getRolloutBucket('delivery-insights', 'canary-user');
  const flagsAtStage = (rolloutPercent) => resolveFeatureFlags(
    'production',
    'canary-user',
    {},
    parseFeatureFlagConfig(JSON.stringify({
      'delivery-insights': { enabled: true, rolloutPercent },
    })),
  ).find((flag) => flag.key === 'delivery-insights');

  [1, 10, 50, 100].forEach((stage) => {
    expect(flagsAtStage(stage).targeted).toBe(bucket < stage);
    expect(flagsAtStage(stage).rolloutBucket).toBe(bucket);
  });
  expect(flagsAtStage(100).enabled).toBe(true);
});

test('assigns two stable experiment variants from the normalized user identity', () => {
  expect(assignExperimentVariant(EXPERIMENT_KEY, '@Team-Member'))
    .toBe(assignExperimentVariant(EXPERIMENT_KEY, 'team-member'));

  const assignedVariants = new Set(
    Array.from({ length: 100 }, (_, index) => assignExperimentVariant(EXPERIMENT_KEY, `user-${index}`)),
  );
  expect(assignedVariants).toEqual(new Set(['control', 'treatment']));
});

test('persists an anonymous browser identity when no default user is configured', () => {
  const firstUser = getDefaultTargetUser();
  const secondUser = getDefaultTargetUser();
  expect(firstUser).toMatch(/^visitor-/);
  expect(secondUser).toBe(firstUser);
});

test('records exposure and interaction events in the browser event log', () => {
  const afterExposure = recordExperimentEvent(EXPERIMENT_KEY, 'Team-Member', 'control', 'exposure');
  const afterInteraction = recordExperimentEvent(EXPERIMENT_KEY, 'Team-Member', 'control', 'interaction');

  expect(afterExposure[0]).toMatchObject({
    experiment: EXPERIMENT_KEY,
    user: 'team-member',
    variant: 'control',
    event: 'exposure',
  });
  expect(afterInteraction.map((event) => event.event)).toEqual(['exposure', 'interaction']);
  expect(readExperimentEvents()).toHaveLength(2);
});
