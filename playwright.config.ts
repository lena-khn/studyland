import { defineConfig } from '@playwright/test';

// E2E_URL tests a build that is already running; PW_CHANNEL=msedge (or chrome) uses an installed browser.
const url = process.env.E2E_URL;
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  use: { baseURL: url ?? 'http://localhost:4173', channel: process.env.PW_CHANNEL, viewport: { width: 1280, height: 800 } },
  webServer: url ? undefined : { command: 'npm run build && npm run preview -- --port 4173', port: 4173, reuseExistingServer: true, timeout: 180_000 },
});
