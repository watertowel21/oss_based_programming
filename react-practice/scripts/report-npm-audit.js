const fs = require("fs");
const path = require("path");

const reportPath = process.argv[2];
if (!reportPath) {
  throw new Error("Usage: node scripts/report-npm-audit.js <npm-audit.json>");
}

const absoluteReportPath = path.resolve(reportPath);
const auditContent = fs.readFileSync(absoluteReportPath, "utf8").replace(/^\uFEFF/, "");
const audit = JSON.parse(auditContent);
if (!audit.metadata || !audit.metadata.vulnerabilities) {
  throw new Error(
    `npm audit returned no vulnerability metadata: ${JSON.stringify(audit.error || audit)}`
  );
}

const counts = audit.metadata.vulnerabilities;
const total = counts.total || 0;
const lines = [
  "# npm dependency security audit",
  "",
  `Total findings: **${total}**`,
  "",
  "| Severity | Count |",
  "| --- | ---: |",
  ...["critical", "high", "moderate", "low", "info"].map(
    (severity) => `| ${severity} | ${counts[severity] || 0} |`
  ),
  "",
];

const findings = Object.entries(audit.vulnerabilities || {});
if (findings.length) {
  lines.push("| Package | Severity | Direct | Fix available | Advisory |");
  lines.push("| --- | --- | --- | --- | --- |");
  for (const [name, vulnerability] of findings) {
    const advisoryUrls = [
      vulnerability.url,
      ...(vulnerability.via || [])
        .filter((entry) => typeof entry === "object")
        .map((entry) => entry.url),
    ]
      .filter((url, index, urls) => {
        if (!url || urls.indexOf(url) !== index) return false;
        try {
          return new URL(url).protocol === "https:";
        } catch {
          return false;
        }
      })
      .map((url) => `<${url.replace(/\|/g, "%7C")}>`);
    const advisory = advisoryUrls.join(", ");
    const fix = vulnerability.fixAvailable ? "Yes" : "No";
    lines.push(
      `| ${name} | ${vulnerability.severity} | ${vulnerability.isDirect ? "Yes" : "No"} | ${fix} | ${advisory} |`
    );
  }
} else {
  lines.push("No vulnerable packages were reported.");
}

const outputPath = path.join(path.dirname(absoluteReportPath), "npm-audit-report.md");
fs.writeFileSync(outputPath, `${lines.join("\n")}\n`);
const summary = process.env.GITHUB_STEP_SUMMARY;
if (summary) {
  fs.appendFileSync(summary, `${lines.join("\n")}\n`);
}
const output = process.env.GITHUB_OUTPUT;
if (output) {
  fs.appendFileSync(output, `total=${total}\n`);
}
console.log(`Wrote ${outputPath} with ${total} findings.`);
