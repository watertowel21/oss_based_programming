const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const test = require("node:test");

const scriptPath = path.join(__dirname, "report-npm-audit.js");

test("writes a markdown summary for npm audit findings", (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "npm-audit-report-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const inputPath = path.join(directory, "audit.json");
  fs.writeFileSync(
    inputPath,
    JSON.stringify({
      metadata: {
        vulnerabilities: {
          total: 1,
          critical: 0,
          high: 1,
          moderate: 0,
          low: 0,
          info: 0,
        },
      },
      vulnerabilities: {
        "sample-package": {
          severity: "high",
          isDirect: false,
          fixAvailable: true,
          via: [{ url: "https://example.com/advisory" }],
        },
      },
    })
  );

  const result = spawnSync(process.execPath, [scriptPath, inputPath], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  const markdown = fs.readFileSync(path.join(directory, "npm-audit-report.md"), "utf8");
  assert.match(markdown, /Total findings: \*\*1\*\*/);
  assert.match(markdown, /sample-package \| high \| No \| Yes/);
});

test("fails when npm audit output has no vulnerability metadata", (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "npm-audit-invalid-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const inputPath = path.join(directory, "audit.json");
  fs.writeFileSync(inputPath, JSON.stringify({ error: { code: "ENETWORK" } }));

  const result = spawnSync(process.execPath, [scriptPath, inputPath], {
    encoding: "utf8",
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /no vulnerability metadata/);
});
