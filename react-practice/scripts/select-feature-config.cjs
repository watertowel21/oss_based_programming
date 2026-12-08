const fs = require("node:fs");
const { selectFeatureConfig } = require("./feature-config.cjs");

const [publishedManifestPath] = process.argv.slice(2);
const publishedConfig = publishedManifestPath && fs.existsSync(publishedManifestPath)
  ? fs.readFileSync(publishedManifestPath, "utf8")
  : null;
const selectedConfig = selectFeatureConfig(
  publishedConfig,
  process.env.REACT_APP_FEATURE_FLAGS || "",
);
const output = process.env.GITHUB_OUTPUT;

if (output) {
  fs.appendFileSync(output, `flags=${JSON.stringify(selectedConfig)}\n`);
} else {
  console.log(JSON.stringify(selectedConfig));
}
