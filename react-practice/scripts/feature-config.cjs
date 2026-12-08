const defaultFlags = require("../src/feature-flags.defaults.json");

const rolloutStages = [1, 10, 50, 100];

function normalizeFeatureConfig(rawConfig) {
  let parsed = rawConfig === undefined || rawConfig === null ? {} : rawConfig;
  if (typeof rawConfig === "string") {
    try {
      parsed = rawConfig.trim() ? JSON.parse(rawConfig) : {};
    } catch (error) {
      throw new Error(`Feature flag configuration is not valid JSON: ${error.message}`);
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Feature flag configuration must be a JSON object.");
  }

  const knownKeys = new Set(defaultFlags.map((flag) => flag.key));
  for (const key of Object.keys(parsed)) {
    if (!knownKeys.has(key)) throw new Error(`Unknown feature flag: ${key}.`);
  }

  return Object.fromEntries(defaultFlags.map((defaultFlag) => {
    const config = parsed[defaultFlag.key] || {};
    if (!config || typeof config !== "object" || Array.isArray(config)) {
      throw new Error(`Configuration for ${defaultFlag.key} must be an object.`);
    }

    const value = {
      enabled: config.enabled === undefined ? defaultFlag.enabled : config.enabled,
      environments: config.environments === undefined ? defaultFlag.environments : config.environments,
      users: config.users === undefined ? defaultFlag.users : config.users,
      rolloutPercent: config.rolloutPercent === undefined
        ? defaultFlag.rolloutPercent
        : config.rolloutPercent,
    };

    if (typeof value.enabled !== "boolean") {
      throw new Error(`The enabled value for ${defaultFlag.key} must be true or false.`);
    }
    if (!Array.isArray(value.environments) || value.environments.some((entry) => typeof entry !== "string")) {
      throw new Error(`The environments value for ${defaultFlag.key} must be an array of strings.`);
    }
    if (!Array.isArray(value.users) || value.users.some((entry) => typeof entry !== "string")) {
      throw new Error(`The users value for ${defaultFlag.key} must be an array of strings.`);
    }
    if (!Number.isInteger(value.rolloutPercent) || value.rolloutPercent < 0 || value.rolloutPercent > 100) {
      throw new Error(`The rolloutPercent value for ${defaultFlag.key} must be an integer from 0 to 100.`);
    }

    return [defaultFlag.key, value];
  }));
}

function createCanaryConfigs(rawConfig, flagKey, rolloutPercent) {
  if (!knownFlag(flagKey)) throw new Error(`Unknown feature flag: ${flagKey}.`);
  if (!rolloutStages.includes(rolloutPercent)) {
    throw new Error(`Canary rollout must use one of these stages: ${rolloutStages.join(", ")}.`);
  }

  const previous = normalizeFeatureConfig(rawConfig);
  const previousFlag = previous[flagKey];
  const stageIndex = rolloutStages.indexOf(previousFlag.rolloutPercent);
  if (previousFlag.enabled && previousFlag.rolloutPercent !== 0 && stageIndex === -1) {
    throw new Error(`${flagKey} has an unsupported current rollout percentage.`);
  }
  const expectedStage = !previousFlag.enabled || previousFlag.rolloutPercent === 0
    ? rolloutStages[0]
    : rolloutStages[stageIndex + 1];
  if (!expectedStage) {
    throw new Error(`${flagKey} is already at 100%; no canary stage remains.`);
  }
  if (rolloutPercent !== expectedStage) {
    throw new Error(`Expected the next ${flagKey} canary stage to be ${expectedStage}%.`);
  }

  const canary = {
    ...previous,
    [flagKey]: {
      ...previous[flagKey],
      enabled: true,
      rolloutPercent,
    },
  };
  return { previous, canary };
}

function selectFeatureConfig(publishedConfig, initialConfig) {
  if (publishedConfig === null || publishedConfig === undefined) {
    return normalizeFeatureConfig(initialConfig);
  }

  const published = normalizeFeatureConfig(publishedConfig);
  if (typeof initialConfig !== "string" || !initialConfig.trim()) return published;

  const configuredTargets = normalizeFeatureConfig(initialConfig);
  const allFlagsOff = Object.values(configuredTargets).every(
    (flag) => !flag.enabled && flag.rolloutPercent === 0,
  );
  if (allFlagsOff) return configuredTargets;

  return Object.fromEntries(defaultFlags.map((flag) => [
    flag.key,
    {
      ...published[flag.key],
      environments: configuredTargets[flag.key].environments,
      users: configuredTargets[flag.key].users,
    },
  ]));
}

function knownFlag(flagKey) {
  return defaultFlags.some((flag) => flag.key === flagKey);
}

module.exports = {
  createCanaryConfigs,
  normalizeFeatureConfig,
  rolloutStages,
  selectFeatureConfig,
};
