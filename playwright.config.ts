import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.browser.ts',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    acceptDownloads: true,
    // Same zone the app uses for "today" (src/lib/schoolDate.ts), as on the school's computers.
    timezoneId: 'America/Sao_Paulo',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {},
  },
  webServer: {
    command: 'bun run build && bun run preview --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    env: { VITE_ENABLE_INSTITUTIONAL_MODE: 'false' },
  },
});
