import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'e2e',testMatch:'institutional_login.browser.ts',workers:1,timeout:45000,
  use:{
    baseURL:'http://127.0.0.1:4174',
    launchOptions:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{},
  },
  webServer:{
    command:'bun x vite --host 127.0.0.1 --port 4174 --strictPort',
    url:'http://127.0.0.1:4174',reuseExistingServer:false,
    env:{
      VITE_FIREBASE_TRANSPORT:process.env.MENTORIA_TEST_TRANSPORT || 'functions',
      VITE_ENABLE_INSTITUTIONAL_MODE:'true',VITE_PRIVATE_LINK_MODE:'false',VITE_FIREBASE_LOCAL_TEST:'true',
      VITE_FIREBASE_PROJECT_ID:'demo-mentoria360',VITE_FIREBASE_API_KEY:'fake-api-key',
      VITE_FIREBASE_AUTH_DOMAIN:'demo-mentoria360.firebaseapp.com',VITE_FIREBASE_APP_ID:'1:123:web:synthetic',
    },
  },
});
