import { defineConfig } from '@playwright/test';

const ci = !!process.env.CI;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: ci ? 3 : 4,
  forbidOnly: ci,
  reporter: 'list',
  timeout: 120_000,
  use: {
    actionTimeout: 10_000,
    baseURL: 'http://localhost:3061',
    viewport: { width: 400, height: 300 },
    // Real Chrome. Playwright's default headless shell has no microphone support.
    channel: 'chrome',
    // CI draws in software, so these tests check behaviour and never speed.
    launchOptions: {
      args: ci
        ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream']
        : ['--use-fake-device-for-media-stream'],
    },
  },
  webServer: { command: 'npm run preview', port: 3061, reuseExistingServer: !ci },
});
