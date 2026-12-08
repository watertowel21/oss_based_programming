const assert = require("node:assert/strict");

async function verifyPublishedConfig() {
  const pagesUrl = process.env.PAGES_URL;
  const expectedConfig = JSON.parse(process.env.EXPECTED_FEATURE_FLAGS || "null");
  if (!pagesUrl || !expectedConfig) {
    throw new Error("PAGES_URL and EXPECTED_FEATURE_FLAGS are required.");
  }

  const manifestUrl = new URL("feature-flags.json", pagesUrl.endsWith("/") ? pagesUrl : `${pagesUrl}/`);
  const response = await fetch(manifestUrl);
  if (!response.ok) throw new Error(`Feature flag manifest returned HTTP ${response.status}.`);
  const publishedConfig = await response.json();

  assert.deepStrictEqual(publishedConfig, expectedConfig, "Published flags do not match the expected rollout configuration.");
  console.log(`Published feature flag config verified at ${manifestUrl}.`);
}

verifyPublishedConfig().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
