import { defineConfig } from '@playwright/test';

/**
 * Base compartilhada contra os emuladores do Firebase (projeto fictício demo-mentoria360).
 * Rode com: bun run test:shared  (abre os emuladores de Auth e Firestore e roda e2e/*.shared.ts)
 */
const env = {
  VITE_ENABLE_INSTITUTIONAL_MODE: 'true', VITE_FIREBASE_EMULATORS: 'true', VITE_PRIVATE_LINK_MODE: 'false',
  VITE_FIREBASE_PROJECT_ID: 'demo-mentoria360', VITE_FIREBASE_API_KEY: 'demo-api-key',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo-mentoria360.firebaseapp.com', VITE_FIREBASE_APP_ID: '1:000000000000:web:demo',
};
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.shared.ts',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://127.0.0.1:4174',
    timezoneId: 'America/Sao_Paulo',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {},
  },
  webServer: {
    command: 'vite build --outDir build/shared-test && vite preview --outDir build/shared-test --host 127.0.0.1 --port 4174 --strictPort',
    url: 'http://127.0.0.1:4174',
    reuseExistingServer: !process.env.CI,
    env,
  },
});
