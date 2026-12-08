import defaultFeatureFlags from './feature-flags.defaults.json';

export const DEFAULT_FEATURE_FLAGS = [
  ...defaultFeatureFlags,
];

export const EXPERIMENT_KEY = 'delivery-summary-layout';
export const EXPERIMENT_VARIANTS = ['control', 'treatment'];

const EVENT_STORAGE_KEY = 'pulseboard-experiment-events';
const BROWSER_USER_STORAGE_KEY = 'pulseboard-rollout-user';

function hashIdentity(identity) {
  let hash = 2166136261;
  for (let index = 0; index < identity.length; index += 1) {
    hash ^= identity.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function normalizeTargetUser(user) {
  return (user || '').trim().replace(/^@/, '').toLowerCase() || 'anonymous';
}

export function getDefaultTargetUser() {
  if (process.env.REACT_APP_FEATURE_USER) return normalizeTargetUser(process.env.REACT_APP_FEATURE_USER);

  const savedUser = window.localStorage.getItem(BROWSER_USER_STORAGE_KEY);
  if (savedUser) return savedUser;

  const randomId = window.crypto && window.crypto.randomUUID
    ? window.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const browserUser = `visitor-${randomId}`;
  window.localStorage.setItem(BROWSER_USER_STORAGE_KEY, browserUser);
  return browserUser;
}

export function parseFeatureFlagConfig(rawConfig = process.env.REACT_APP_FEATURE_FLAGS) {
  if (!rawConfig) return DEFAULT_FEATURE_FLAGS.map((flag) => ({ ...flag }));

  let configuredFlags;
  try {
    configuredFlags = JSON.parse(rawConfig);
  } catch (error) {
    throw new Error('REACT_APP_FEATURE_FLAGS must contain valid JSON.');
  }

  if (!configuredFlags || typeof configuredFlags !== 'object' || Array.isArray(configuredFlags)) {
    throw new Error('REACT_APP_FEATURE_FLAGS must be a JSON object keyed by feature flag.');
  }

  const knownKeys = new Set(DEFAULT_FEATURE_FLAGS.map((flag) => flag.key));
  Object.keys(configuredFlags).forEach((key) => {
    if (!knownKeys.has(key)) throw new Error(`Unknown feature flag: ${key}.`);
  });

  return DEFAULT_FEATURE_FLAGS.map((defaultFlag) => {
    const config = configuredFlags[defaultFlag.key] || {};
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      throw new Error(`Configuration for ${defaultFlag.key} must be an object.`);
    }

    const enabled = config.enabled === undefined ? defaultFlag.enabled : config.enabled;
    const environments = config.environments === undefined
      ? defaultFlag.environments
      : config.environments;
    const users = config.users === undefined ? defaultFlag.users : config.users;
    const rolloutPercent = config.rolloutPercent === undefined
      ? defaultFlag.rolloutPercent
      : config.rolloutPercent;

    if (typeof enabled !== 'boolean') {
      throw new Error(`The enabled value for ${defaultFlag.key} must be true or false.`);
    }
    if (!isStringArray(environments)) {
      throw new Error(`The environments value for ${defaultFlag.key} must be an array of strings.`);
    }
    if (!isStringArray(users)) {
      throw new Error(`The users value for ${defaultFlag.key} must be an array of strings.`);
    }
    if (!Number.isInteger(rolloutPercent) || rolloutPercent < 0 || rolloutPercent > 100) {
      throw new Error(`The rolloutPercent value for ${defaultFlag.key} must be an integer from 0 to 100.`);
    }

    return { ...defaultFlag, enabled, environments, users, rolloutPercent };
  });
}

export function getRolloutBucket(flagKey, user) {
  return hashIdentity(`${flagKey}:${normalizeTargetUser(user)}`) % 100;
}

export function resolveFeatureFlags(environment, user, overrides = {}, definitions = DEFAULT_FEATURE_FLAGS) {
  const currentEnvironment = (environment || '').trim().toLowerCase();
  const currentUser = normalizeTargetUser(user);

  return definitions.map((flag) => {
    const environmentMatches = flag.environments.length === 0
      || flag.environments.some((target) => target.toLowerCase() === currentEnvironment);
    const userMatches = flag.users.length === 0
      || flag.users.some((target) => normalizeTargetUser(target) === currentUser);
    const rolloutBucket = getRolloutBucket(flag.key, currentUser);
    const rolloutMatches = rolloutBucket < flag.rolloutPercent;
    const targeted = environmentMatches && userMatches && rolloutMatches;
    const localEnabled = overrides[flag.key] === undefined
      ? flag.enabled
      : overrides[flag.key];

    return {
      ...flag,
      targeted,
      rolloutBucket,
      enabled: targeted && localEnabled,
    };
  });
}

export function assignExperimentVariant(experimentKey, user) {
  const identity = `${experimentKey}:${normalizeTargetUser(user)}`;
  return EXPERIMENT_VARIANTS[hashIdentity(identity) % EXPERIMENT_VARIANTS.length];
}

export function readExperimentEvents() {
  const storedEvents = window.localStorage.getItem(EVENT_STORAGE_KEY);
  if (!storedEvents) return [];

  const events = JSON.parse(storedEvents);
  if (!Array.isArray(events)) {
    throw new Error('Saved experiment events are invalid. Clear the event log to continue.');
  }
  return events;
}

export function recordExperimentEvent(experimentKey, user, variant, eventName) {
  const events = readExperimentEvents();
  const event = {
    id: `${Date.now()}-${events.length + 1}`,
    experiment: experimentKey,
    user: normalizeTargetUser(user),
    variant,
    event: eventName,
    occurredAt: new Date().toISOString(),
  };
  const updatedEvents = [...events, event].slice(-200);
  window.localStorage.setItem(EVENT_STORAGE_KEY, JSON.stringify(updatedEvents));
  return updatedEvents;
}

export function clearExperimentEvents() {
  window.localStorage.removeItem(EVENT_STORAGE_KEY);
}
