# TestAxeCore

Automated web accessibility (a11y) testing suite powered by **Playwright** and **`@axe-core/playwright`**, complete with a custom HTML report generator (`generate-report.js`).

## Tech Stack

- **Browser Automation:** `@playwright/test`
- **Accessibility Engine:** `axe-core` & `@axe-core/playwright`
- **Reporting:** Custom report builder (`generate-report.js`) + Playwright HTML Reporter

## Getting Started

```bash
npm install
npx playwright install chromium
```

## Running Tests & Reports

```bash
npm run test:chromium    # Run accessibility tests headless on Chromium
npm run test:headed      # Run headed on Chromium
npm run test:ui          # Launch Playwright interactive UI mode
npm run test:report      # Open Playwright HTML report
npm run report:a11y      # Generate custom accessibility summary report
```
