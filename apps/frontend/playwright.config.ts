import { defineConfig } from '@playwright/test';

const baseURL = 'http://localhost:5174';
const apiPort = '3001';

export default defineConfig({
  testDir: './e2e',
  webServer: [
    {
      command: 'node --conditions=development ../backend/tests/browser-server.ts',
      env: { PORT: apiPort, FRONTEND_ORIGIN: baseURL },
      url: `http://localhost:${apiPort}/api/v1/health`,
      timeout: 180_000,
    },
    {
      command: 'pnpm exec vite preview --port 5174 --strictPort',
      env: { API_PROXY_PORT: apiPort },
      url: baseURL,
    },
  ],
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chromium',
  },
});
