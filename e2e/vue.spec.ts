import { test, expect } from '@playwright/test'

test('显示平台登录页', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByText('建筑安全智能监控平台').first()).toBeVisible()
  await expect(page.getByRole('button', { name: '登录' })).toBeVisible()
})
