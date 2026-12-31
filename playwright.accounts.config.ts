import { defineConfig, devices } from '@playwright/test';

/**
 * Accounts end to end: the web build with accounts on, the real API, a real
 * PostgreSQL and a stand-in for Google's servers. Needs TEST_DATABASE_URL (a
 * throwaway database), Python with `pip install -e engine[dev]`, and
 * `npm run build:web:accounts`.
 */
const SITE = 'http://127.0.0.1:8162';
const API_PORT = 8163;
const GOOGLE = 'http://127.0.0.1:8164';
const PYTHON = process.env.PYTHON ?? 'python';

export default defineConfig({
  testDir: './e2e',
  testMatch: 'accounts.spec.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : 2,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, baseURL: SITE, trace: 'off', screenshot: 'only-on-failure', timezoneId: 'Asia/Kolkata' },
  webServer: [
    { command: `${PYTHON} engine/tests/accounts/fake_oidc.py 8164`, url: `${GOOGLE}/keys`, reuseExistingServer: false },
    {
      command: `${PYTHON} -m uvicorn patri_engine.api:app --port ${API_PORT}`,
      cwd: './engine',
      env: {
        DATABASE_URL: process.env.TEST_DATABASE_URL ?? '', PATRI_BASE_URL: SITE,
        GOOGLE_ISSUER: GOOGLE, GOOGLE_CLIENT_ID: 'test-client', GOOGLE_CLIENT_SECRET: 'test-secret',
      },
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
    },
    { command: 'node scripts/serve-dist.mjs', env: { PORT: '8162', DIST_DIR: 'dist-accounts', API_URL: `http://127.0.0.1:${API_PORT}` }, url: `${SITE}/health`, reuseExistingServer: false },
  ],
});
