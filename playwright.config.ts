import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

const externalBaseUrl = process.env.PLAYWRIGHT_BASE_URL

export default defineConfig({
  testDir: './e2e',
  timeout: 30 * 1000,
  expect: { timeout: 5000 },
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: 'html',
  use: {
    baseURL: externalBaseUrl || (process.env.CI ? 'http://localhost:4173' : 'http://localhost:5173'),
    actionTimeout: 0,
    trace: 'on-first-retry',
    headless: process.env.PLAYWRIGHT_HEADLESS === 'true' || Boolean(process.env.CI),
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  // 指定 PLAYWRIGHT_BASE_URL 时直接检查已运行的 Docker 前端，否则启动本地开发服务。
  ...(externalBaseUrl
    ? {}
    : {
        webServer: {
          command: process.env.CI ? 'npm run preview' : 'npm run dev',
          port: process.env.CI ? 4173 : 5173,
          reuseExistingServer: !process.env.CI,
        },
      }),
})
