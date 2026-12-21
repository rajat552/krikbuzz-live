import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:3000',
    headless: true,
  },
  webServer: [
    {
      command: 'node apps/api/dist/server.js',
      port: 4000,
      reuseExistingServer: true,
      timeout: 30_000,
      env: {
        AI_PROVIDER: 'local',
      },
    },
    {
      command: 'npx next start -p 3000',
      cwd: './apps/web',
      port: 3000,
      reuseExistingServer: true,
      timeout: 30_000,
    },
  ],
});
