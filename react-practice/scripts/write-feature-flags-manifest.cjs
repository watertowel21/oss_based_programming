const fs = require("node:fs");
const path = require("node:path");
const { normalizeFeatureConfig } = require("./feature-config.cjs");

const manifestPath = path.join(process.cwd(), "build", "feature-flags.json");
const manifest = normalizeFeatureConfig(process.env.REACT_APP_FEATURE_FLAGS);
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote feature flag manifest to ${manifestPath}.`);
