const fs = require("node:fs");
const { createCanaryConfigs } = require("./feature-config.cjs");

const [previousManifestPath] = process.argv.slice(2);
const flagKey = process.env.CANARY_FLAG_KEY;
const rolloutPercent = Number(process.env.CANARY_ROLLOUT_PERCENT);

if (!flagKey || !process.env.CANARY_ROLLOUT_PERCENT) {
  throw new Error("CANARY_FLAG_KEY and CANARY_ROLLOUT_PERCENT are required.");
}

const previousConfig = previousManifestPath && fs.existsSync(previousManifestPath)
  ? fs.readFileSync(previousManifestPath, "utf8")
  : process.env.REACT_APP_FEATURE_FLAGS || "";
const configs = createCanaryConfigs(previousConfig, flagKey, rolloutPercent);
const output = process.env.GITHUB_OUTPUT;

if (output) {
  fs.appendFileSync(
    output,
    `previous_flags=${JSON.stringify(configs.previous)}\ncanary_flags=${JSON.stringify(configs.canary)}\n`,
  );
} else {
  console.log(JSON.stringify(configs));
}
