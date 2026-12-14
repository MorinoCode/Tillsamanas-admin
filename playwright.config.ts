import { defineConfig, devices } from '@playwright/test';

const adminPort = Number(process.env.ADMIN_PORT || 3355);
const adminBase = `http://localhost:${adminPort}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: adminBase,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node tests/mock-backend.mjs',
      url: 'http://127.0.0.1:4999/health',
      reuseExistingServer: false,
      timeout: 20_000,
    },
    {
      command: `npx next dev -p ${adminPort}`,
      url: `${adminBase}/login`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ADMIN_API_URL: 'http://127.0.0.1:4999',
        ADMIN_SESSION_SECRET: 'local-admin-session-secret-0123456789abcdef',
      },
    },
  ],
});
