#!/usr/bin/env node
/**
 * Accessibility Regression Diff Tracker (Current vs Baseline)
 *
 * Compares two SARIF 2.1.0 or summary.json reports to catch NEW WCAG regressions
 * while celebrating FIXED accessibility issues.
 *
 * Usage:
 *   node diff-reports.js --baseline baseline.sarif --current reports/accessibility/accessibility-report.sarif --fail-on-regression
 */
const fs = require('fs');
const path = require('path');

function fingerprintResult(r) {
  const target = r.locations?.[0]?.logicalLocations?.[0]?.fullyQualifiedName || '';
  return `${r.ruleId}:::${target}`;
}

function diffSarifReports(baselineSarif, currentSarif) {
  const baseResults = baselineSarif?.runs?.[0]?.results || [];
  const currResults = currentSarif?.runs?.[0]?.results || [];

  const baseMap = new Map(baseResults.map((r) => [fingerprintResult(r), r]));
  const currMap = new Map(currResults.map((r) => [fingerprintResult(r), r]));

  const regressions = [];
  const fixed = [];
  const persisting = [];

  for (const [key, res] of currMap.entries()) {
    if (!baseMap.has(key)) {
      regressions.push({
        ruleId: res.ruleId,
        impact: res.properties?.impact || res.level || 'minor',
        target: res.locations?.[0]?.logicalLocations?.[0]?.fullyQualifiedName || '',
        message: res.message?.text || '',
      });
    } else {
      persisting.push(key);
    }
  }

  for (const [key, res] of baseMap.entries()) {
    if (!currMap.has(key)) {
      fixed.push({
        ruleId: res.ruleId,
        impact: res.properties?.impact || res.level || 'minor',
        target: res.locations?.[0]?.logicalLocations?.[0]?.fullyQualifiedName || '',
      });
    }
  }

  const lines = [
    '## Accessibility Regression Diff',
    '',
    '| Metric | Count |',
    '| --- | --- |',
    `| Baseline Findings | ${baseResults.length} |`,
    `| Current Findings | ${currResults.length} |`,
    `| **New Regressions** | **${regressions.length}** |`,
    `| Fixed Issues | ${fixed.length} |`,
    `| Persisting Issues | ${persisting.length} |`,
  ];

  if (regressions.length > 0) {
    lines.push('', '### New Regressions Detected', '');
    for (const r of regressions) {
      lines.push(`- **[${String(r.impact).toUpperCase()}] \`${r.ruleId}\`** on \`${r.target}\``);
    }
  }

  if (fixed.length > 0) {
    lines.push('', '### Fixed Since Baseline', '');
    for (const f of fixed) {
      lines.push(`- \`${f.ruleId}\` on \`${f.target}\``);
    }
  }

  return {
    baselineCount: baseResults.length,
    currentCount: currResults.length,
    regressions,
    fixed,
    persistingCount: persisting.length,
    hasRegressions: regressions.length > 0,
    markdown: lines.join('\n') + '\n',
  };
}

function main() {
  const argv = process.argv.slice(2);
  const getArg = (flag) => {
    const idx = argv.indexOf(flag);
    return idx !== -1 ? argv[idx + 1] : null;
  };
  const basePath = getArg('--baseline');
  const currPath = getArg('--current') || path.join(process.cwd(), 'reports', 'accessibility', 'accessibility-report.sarif');
  const failOnRegression = argv.includes('--fail-on-regression');

  if (!basePath || !fs.existsSync(basePath)) {
    console.error('Usage: node diff-reports.js --baseline <baseline.sarif> --current <current.sarif> [--fail-on-regression]');
    process.exit(2);
  }
  if (!fs.existsSync(currPath)) {
    console.error(`Current SARIF file not found: ${currPath}`);
    process.exit(2);
  }

  const base = JSON.parse(fs.readFileSync(basePath, 'utf8'));
  const curr = JSON.parse(fs.readFileSync(currPath, 'utf8'));
  const diff = diffSarifReports(base, curr);

  console.log(diff.markdown);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, diff.markdown, 'utf8');
  }
  if (failOnRegression && diff.hasRegressions) {
    console.error(`❌ Accessibility regression gate FAILED: ${diff.regressions.length} new violation(s).`);
    process.exit(1);
  }
}

module.exports = { diffSarifReports };

if (require.main === module) {
  main();
}
