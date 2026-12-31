import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './browser',
  testIgnore: '**/performance.spec.js',
  snapshotPathTemplate: '{testDir}/baselines/{platform}/{arg}{ext}',
  updateSnapshots: 'none',
  workers: 3,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5184',
    timezoneId: 'Asia/Kolkata',
    locale: 'en-IN',
    trace: 'retain-on-failure',
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5184 --strictPort',
    url: 'http://127.0.0.1:5184',
    reuseExistingServer: !process.env.CI,
  },
});
