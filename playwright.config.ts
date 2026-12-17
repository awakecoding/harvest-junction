import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  timeout: 110_000,
  workers: 1,
  expect: { timeout: 12_000 },
  use: { baseURL: 'http://127.0.0.1:4392', actionTimeout: 12_000, trace: 'retain-on-failure' },
  webServer: {
    command: 'node scripts/serve.mjs',
    env: { PORT: '4392' },
    url: 'http://127.0.0.1:4392/',
    reuseExistingServer: false
  },
  projects: [
    {
      name: 'Chrome',
      use: { browserName: 'chromium', channel: 'chrome', launchOptions: { args: ['--enable-unsafe-swiftshader'] } }
    },
    { name: 'WebKit', use: { browserName: 'webkit' } }
  ]
});
