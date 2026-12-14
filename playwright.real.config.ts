import { defineConfig, devices } from '@playwright/test';

const adminSecret = process.env.ADMIN_SESSION_SECRET;
if (!adminSecret) {
  throw new Error('ADMIN_SESSION_SECRET is required; run npm run test:real-backend');
}
process.env.ADMIN_SESSION_SECRET = adminSecret;

const adminPort = Number(process.env.ADMIN_PORT || 3355);
if (!Number.isInteger(adminPort) || adminPort < 1 || adminPort > 65535) {
  throw new Error('ADMIN_PORT must be a valid TCP port');
}
const adminBase = `http://localhost:${adminPort}`;

const apiBase = (process.env.PROOF_API_URL || 'http://127.0.0.1:4000/api/v1').replace(
  /\/$/,
  ''
);
const adminApi = process.env.ADMIN_API_URL || `${apiBase}/moderation`;

export default defineConfig({
  testDir: './tests/real',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  globalTeardown: './tests/real/global-teardown.ts',
  reporter: [['list']],
  use: {
    baseURL: adminBase,
    // Do not retain a trace that could contain one-time proof credentials.
    trace: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `npx next dev -p ${adminPort}`,
      url: `${adminBase}/login`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ADMIN_API_URL: adminApi,
        ADMIN_SESSION_SECRET: adminSecret,
      },
    },
  ],
});
