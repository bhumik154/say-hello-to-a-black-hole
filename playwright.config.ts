import { defineConfig } from '@playwright/test';

const ci = !!process.env.CI;

export default defineConfig({
  projects: [
    { name: 'app', testDir: 'tests/e2e' },
    // the shaders themselves, on a bench that is not part of the site
    { name: 'gpu', testDir: 'tests/gpu' },
  ],
  fullyParallel: true,
  // Drawing in software takes every core, so browsers side by side would starve each other.
  workers: ci ? 1 : 4,
  forbidOnly: ci,
  reporter: 'list',
  timeout: 120_000,
  use: {
    actionTimeout: 10_000,
    baseURL: 'http://localhost:3061',
    viewport: { width: 400, height: 300 },
    // Real Chrome. Playwright's default headless shell has no microphone support.
    channel: 'chrome',
    screenshot: 'only-on-failure',
    // CI draws in software, so these tests check behaviour and never speed.
    launchOptions: {
      args: ci
        ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream']
        : ['--use-fake-device-for-media-stream'],
    },
  },
  webServer: [
    { command: 'npm run preview', port: 3061, reuseExistingServer: !ci },
    { command: 'npm run dev', port: 3060, reuseExistingServer: !ci },
  ],
});
