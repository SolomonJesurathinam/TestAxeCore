const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { generateAccessibilityReport, evaluateQualityGate, parseCliArgs } = require('../generate-report.js');
const { diffSarifReports } = require('../diff-reports.js');

test('generates deduplicated HTML, CSV, SARIF 2.1.0, and summary JSON reports', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'axecore-unit-'));
  try {
    const scan1 = {
      scanName: 'Home Page',
      url: 'https://example.com/',
      timestamp: '2026-12-30T10:00:00Z',
      violations: [
        {
          id: 'color-contrast',
          impact: 'serious',
          help: 'Elements must meet minimum color contrast ratio thresholds',
          description: 'Ensures contrast between foreground and background meets WCAG 2 AA',
          helpUrl: 'https://dequeuniversity.com/rules/axe/4.10/color-contrast',
          tags: ['wcag2aa', 'wcag143'],
          nodes: [
            { target: ['#hero-btn'], html: '<button id="hero-btn">Go</button>', failureSummary: 'Contrast 2.1:1' },
          ],
        },
      ],
      passes: [
        { id: 'document-title', help: 'Documents must have title', description: 'Title exists', tags: ['wcag2a'], nodes: [{}] },
      ],
    };
    const scan2 = {
      scanName: 'Modal View',
      url: 'https://example.com/modal',
      timestamp: '2026-12-30T10:01:00Z',
      violations: [
        {
          id: 'color-contrast',
          impact: 'serious',
          help: 'Elements must meet minimum color contrast ratio thresholds',
          description: 'Ensures contrast between foreground and background meets WCAG 2 AA',
          helpUrl: 'https://dequeuniversity.com/rules/axe/4.10/color-contrast',
          tags: ['wcag2aa', 'wcag143'],
          nodes: [
            { target: ['#hero-btn'], html: '<button id="hero-btn">Go</button>', failureSummary: 'Contrast 2.1:1' },
          ],
        },
      ],
      passes: [],
    };

    fs.writeFileSync(path.join(tmpDir, 'scan-1.json'), JSON.stringify(scan1));
    fs.writeFileSync(path.join(tmpDir, 'scan-2.json'), JSON.stringify(scan2));

    const result = generateAccessibilityReport({ reportsDir: tmpDir });
    assert.ok(fs.existsSync(result.htmlFile));
    assert.ok(fs.existsSync(result.csvFile));
    assert.ok(fs.existsSync(result.sarifFile));
    assert.ok(fs.existsSync(result.summaryFile));

    // Duplicate node across scan-1 & scan-2 must deduplicate to 1 unique failing node
    assert.equal(result.summary.violatedRules, 1);
    assert.equal(result.summary.totalUniqueFailingNodes, 1);
    assert.equal(result.summary.deduplicatedNodesCount, 1);
    assert.equal(result.summary.impactCounts.serious, 1);

    const sarif = JSON.parse(fs.readFileSync(result.sarifFile, 'utf-8'));
    assert.equal(sarif.version, '2.1.0');
    assert.equal(sarif.runs[0].results.length, 1);
    assert.equal(sarif.runs[0].results[0].ruleId, 'color-contrast');
    assert.equal(sarif.runs[0].results[0].level, 'error');

    // Quality gate checks
    const gateFail = evaluateQualityGate(result.summary, { failOn: ['critical', 'serious'] });
    assert.equal(gateFail.passed, false);
    assert.equal(gateFail.reasons.length, 1);

    const gatePass = evaluateQualityGate(result.summary, { failOn: ['critical'], maxViolations: 2 });
    assert.equal(gatePass.passed, true);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('parses CLI flags for CI quality gate', () => {
  const opts = parseCliArgs(['--fail-on=critical,serious', '--max-violations=3', '--reports-dir', './out']);
  assert.deepEqual(opts.failOn, ['critical', 'serious']);
  assert.equal(opts.maxViolations, 3);
  assert.equal(opts.reportsDir, './out');
});

test('diffSarifReports detects new WCAG regressions and fixed violations cleanly', () => {
  const baseline = {
    runs: [{
      results: [
        { ruleId: 'image-alt', properties: { impact: 'critical' }, locations: [{ logicalLocations: [{ fullyQualifiedName: 'img.hero' }] }] },
        { ruleId: 'color-contrast', properties: { impact: 'serious' }, locations: [{ logicalLocations: [{ fullyQualifiedName: 'button.old' }] }] },
      ],
    }],
  };
  const current = {
    runs: [{
      results: [
        { ruleId: 'image-alt', properties: { impact: 'critical' }, locations: [{ logicalLocations: [{ fullyQualifiedName: 'img.hero' }] }] },
        { ruleId: 'label', properties: { impact: 'critical' }, locations: [{ logicalLocations: [{ fullyQualifiedName: 'input#email' }] }] },
      ],
    }],
  };
  const diff = diffSarifReports(baseline, current);
  assert.equal(diff.hasRegressions, true);
  assert.equal(diff.regressions.length, 1);
  assert.equal(diff.regressions[0].ruleId, 'label');
  assert.equal(diff.fixed.length, 1);
  assert.equal(diff.fixed[0].ruleId, 'color-contrast');
  assert.equal(diff.persistingCount, 1);
});
