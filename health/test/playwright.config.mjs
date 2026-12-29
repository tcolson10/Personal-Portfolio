import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.', testMatch: 'e2e.spec.mjs', fullyParallel: true, workers: 4, timeout: 20000, reporter: 'line', outputDir: '../../test-results',
  use: { baseURL: 'http://localhost:4320', trace: 'off' },
  projects: [['phone', 390, 844], ['tablet', 768, 1024], ['desktop', 1440, 900]].map(([name, width, height]) => ({ name, use: { viewport: { width, height }, hasTouch: name !== 'desktop' } })).concat([{ name: 'phone-webkit', use: { browserName: 'webkit', viewport: { width: 390, height: 844 } } }]),
  webServer: { command: 'node health/scripts/build.mjs && node health/scripts/dev.mjs', cwd: '../..', env: { HEALTH_SANDBOX: '1', PORT: '4320' }, url: 'http://localhost:4320/health/privacy', reuseExistingServer: false },
});
