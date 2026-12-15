import { defineConfig } from '@playwright/test';
import { SWIFTSHADER_ARGS } from './src/throttle';

// Run with `pnpm test:e2e` from the repo root. Never part of `pnpm test` or CI's default jobs.
export default defineConfig({
  testDir: 'tests',
  globalSetup: './src/globalSetup.ts',
  workers: 1,
  retries: 0,
  timeout: 120_000,
  reporter: 'list',
  use: {
    browserName: 'chromium',
    launchOptions: { args: SWIFTSHADER_ARGS },
  },
});
