import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4189';
export default defineConfig({
  testDir: './browser',
  testMatch: 'performance.spec.js',
  outputDir: 'test-results/profile',
  use: { baseURL },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4189 --strictPort',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
