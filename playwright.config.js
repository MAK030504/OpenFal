import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

export default defineConfig({
  testDir: './tests',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4279',
    channel: existsSync('/Applications/Google Chrome.app') ? 'chrome' : undefined,
    viewport: { width: 1280, height: 900 },
  },
  webServer: {
    command: 'npm run preview -- --port 4279 --strictPort',
    url: 'http://127.0.0.1:4279',
    reuseExistingServer: false,
  },
})
