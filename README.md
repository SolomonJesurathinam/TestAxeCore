<div align="center">

# TestAxeCore · WCAG Accessibility Platform

**Automated WCAG 2.1 / 2.2 accessibility auditing built on Playwright & Deque `axe-core` — with visual violation screenshots, SARIF 2.1.0 GitHub Code Scanning, CI Quality Gates, and Baseline Regression Diffs.**

![Playwright](https://img.shields.io/badge/Engine-Playwright_+_axe--core-2EAD33?style=flat-square)
![SARIF](https://img.shields.io/badge/Security_Tab-SARIF_2.1.0-2563EB?style=flat-square)
![WCAG](https://img.shields.io/badge/Standard-WCAG_2.1_/_2.2_AA-8B5CF6?style=flat-square)
![Version](https://img.shields.io/badge/Release-v3.0-09090B?style=flat-square)

</div>

---

## CI/CD Audit Pipeline

```mermaid
flowchart LR
    Target["Live URL or Playwright E2E Flow"] --> Axe["axe-core Multi-Screen Scan"]
    Axe --> Shot["Auto-Highlight + Node Screenshots"]
    Axe --> Dedup["Cross-Scan Deduplicator"]
    Dedup --> HTML["Executive HTML Report"]
    Dedup --> CSV["Bug Tracker CSV"]
    Dedup --> SARIF["SARIF 2.1.0 (GitHub Code Scanning)"]
    SARIF --> Diff["Baseline Regression Diff + CI Quality Gate"]
```

---

## Standout Features (v3.0)

- **Visual Violation Screenshots:** Injects high-contrast red bounding boxes + rule labels around violated DOM elements and embeds screenshots in the HTML report lightbox
- **Cross-Scan Deduplication:** Aggregates identical violations across modals/pages so teams fix root causes once
- **SARIF 2.1.0 + `summary.json`:** Upload accessibility violations straight into GitHub's Security / Code Scanning tab
- **Baseline Regression Diff (`diff-reports.js`):** Enforce **zero new regressions** on legacy apps via `--fail-on-regression` while tracking fixed issues
- **CI Quality Gates & CLI Scanner:** Scan any live URL in one command (`npm run scan -- --url https://example.com --fail-on critical,serious`)

## Commands

```bash
npm install && npx playwright install chromium

# Scan any live URL from CLI
npm run scan -- --url https://example.com --tags wcag2a,wcag2aa,wcag21aa --fail-on critical,serious

# Rebuild HTML + CSV + SARIF + JSON reports
npm run report:a11y

# Enforce WCAG severity quality gate
npm run report:gate

# Compare current SARIF against a baseline (fail only on NEW regressions)
npm run report:diff -- --baseline baseline.sarif --current reports/accessibility/accessibility-report.sarif --fail-on-regression

# Run unit tests (no browser needed)
npm run test:unit
```
