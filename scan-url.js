#!/usr/bin/env node
/**
 * Standalone CLI WCAG Accessibility Scanner
 *
 * Usage:
 *   node scan-url.js --url https://example.com --tags wcag2a,wcag2aa,wcag21aa --fail-on critical,serious
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;
const { generateAccessibilityReport, evaluateQualityGate } = require('./generate-report.js');

function parseArgs(argv) {
  const opts = {
    urls: [],
    tags: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
    outDir: path.join(process.cwd(), 'reports', 'accessibility'),
    failOn: [],
    maxViolations: null,
    waitMs: 1000,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--url' && argv[i + 1]) {
      opts.urls.push(argv[++i]);
    } else if (a.startsWith('--url=')) {
      opts.urls.push(a.slice('--url='.length));
    } else if (a === '--tags' && argv[i + 1]) {
      opts.tags = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    } else if (a.startsWith('--tags=')) {
      opts.tags = a.slice('--tags='.length).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (a === '--out' && argv[i + 1]) {
      opts.outDir = path.resolve(argv[++i]);
    } else if (a === '--fail-on' && argv[i + 1]) {
      opts.failOn = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    } else if (a.startsWith('--fail-on=')) {
      opts.failOn = a.slice('--fail-on='.length).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (a === '--max-violations' && argv[i + 1]) {
      opts.maxViolations = Number(argv[++i]);
    } else if (!a.startsWith('--') && /^https?:\/\//i.test(a)) {
      opts.urls.push(a);
    }
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.urls.length === 0) {
    console.error('Usage: node scan-url.js --url <https://...> [--tags wcag2a,wcag2aa] [--fail-on critical,serious]');
    process.exit(2);
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    for (let idx = 0; idx < opts.urls.length; idx++) {
      const targetUrl = opts.urls[idx];
      console.log(`🔍 Scanning [${idx + 1}/${opts.urls.length}]: ${targetUrl}`);
      await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForTimeout(opts.waitMs);

      let builder = new AxeBuilder({ page });
      if (opts.tags.length > 0) builder = builder.withTags(opts.tags);
      const results = await builder.analyze();

      const slug = targetUrl.replace(/^https?:\/\//i, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 50);
      const scanName = `Scan ${idx + 1} (${targetUrl})`;
      const jsonPath = path.join(opts.outDir, `scan-${idx + 1}-${slug || 'page'}.json`);

      fs.writeFileSync(
        jsonPath,
        JSON.stringify(
          {
            scanName,
            url: page.url(),
            timestamp: new Date().toISOString(),
            violations: results.violations,
            passes: results.passes,
            incomplete: results.incomplete,
            inapplicable: results.inapplicable,
          },
          null,
          2
        ),
        'utf-8'
      );
      console.log(`   Violations: ${results.violations.length} | Passes: ${results.passes.length}`);
    }
  } finally {
    await browser.close();
  }

  const report = generateAccessibilityReport({ reportsDir: opts.outDir });
  if (report && (opts.failOn.length > 0 || opts.maxViolations !== null)) {
    const gate = evaluateQualityGate(report.summary, opts);
    if (!gate.passed) {
      console.error('❌ Accessibility Quality Gate FAILED:\n  - ' + gate.reasons.join('\n  - '));
      process.exit(1);
    }
    console.log('✅ Accessibility Quality Gate PASSED.');
  }
}

main().catch((err) => {
  console.error('❌ Scan failed:', err.message);
  process.exit(1);
});
