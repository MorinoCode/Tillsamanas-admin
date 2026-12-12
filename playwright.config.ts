import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3355',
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
      command: 'npm run dev',
      url: 'http://localhost:3355/login',
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ADMIN_API_URL: 'http://127.0.0.1:4999',
        ADMIN_SESSION_SECRET: 'local-admin-session-secret-0123456789abcdef',
      },
    },
  ],
});
