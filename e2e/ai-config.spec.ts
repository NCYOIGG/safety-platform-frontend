import { expect, test, type Page, type Route } from '@playwright/test'

function success(data: unknown) {
  return { code: 0, message: '操作成功', data, traceId: 'e2e-ai-config' }
}

const task = {
  id: 17,
  cameraId: 7,
  deviceId: 27,
  deviceCode: 'CAM-007',
  cameraName: '东门出入口摄像头',
  siteId: 1,
  siteName: '滨江智慧工地一期',
  enabled: true,
  frameIntervalSeconds: 5,
  timeoutMs: 3000,
  runtimeStatus: 'IDLE',
  totalFrames: 126,
  consecutiveFailures: 0,
  lastAttemptAt: '2026-07-21T10:10:00',
  lastSuccessAt: '2026-07-21T10:09:58',
  lastFailureAt: null,
  lastError: null,
  version: 4,
  updatedAt: '2026-07-21T10:10:00',
}

const rules = [
  { id: 1, riskType: 'NO_HELMET', enabled: true, confidenceThreshold: 0.7, version: 3 },
  { id: 2, riskType: 'NO_SAFETY_VEST', enabled: true, confidenceThreshold: 0.65, version: 2 },
  { id: 3, riskType: 'NO_MASK', enabled: true, confidenceThreshold: 0.6, version: 2 },
  { id: 4, riskType: 'SMOKING', enabled: true, confidenceThreshold: 0.5, version: 1 },
  { id: 5, riskType: 'OPEN_FLAME', enabled: true, confidenceThreshold: 0.5, version: 1 },
].map((rule) => ({ ...rule, updatedAt: '2026-07-21T10:10:00' }))

async function spaNavigate(page: Page, path: string) {
  await page.evaluate((nextPath) => {
    window.history.pushState({}, '', nextPath)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

async function prepare(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('buildsafe_access_token', 'e2e-token'))
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route: Route) => {
      const request = route.request()
      const { pathname } = new URL(request.url())
      if (pathname === '/api/auth/me') {
        return route.fulfill({
          json: success({
            id: 1,
            username: 'admin',
            realName: '测试管理员',
            email: 'admin@example.com',
            roles: ['SUPER_ADMIN'],
            permissions: ['safety:ai-config:view', 'safety:ai-config:update'],
            createdAt: '2026-07-21T09:00:00',
          }),
        })
      }
      if (pathname === '/api/system/menus/current') {
        return route.fulfill({
          json: success([
            {
              id: 21,
              menuName: 'AI 任务配置',
              menuType: 'MENU',
              routeName: 'AiTaskConfig',
              routePath: '/ai/config',
              componentPath: 'ai/config/index',
              permissionCode: 'safety:ai-config:view',
              icon: 'BrainCircuit',
              sortOrder: 5,
              visible: true,
              status: 'ENABLED',
              cacheable: true,
              children: [],
            },
          ]),
        })
      }
      if (pathname === '/api/safety/ai/tasks') return route.fulfill({ json: success([task]) })
      if (pathname === '/api/safety/ai/risk-rules' && request.method() === 'GET') {
        return route.fulfill({ json: success(rules) })
      }
      const ruleMatch = pathname.match(/^\/api\/safety\/ai\/risk-rules\/(\w+)$/)
      if (ruleMatch && request.method() === 'PUT') {
        const payload = request.postDataJSON()
        return route.fulfill({
          json: success({
            ...rules.find((rule) => rule.riskType === ruleMatch[1]),
            ...payload,
            version: payload.version + 1,
          }),
        })
      }
      return route.fulfill({ status: 404, json: success(null) })
    },
  )
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: '综合首页' })).toBeVisible()
  await expect(page.locator('.el-message')).toHaveCount(0, { timeout: 5000 })
}

test('风险识别规则在桌面和窄屏下保持可编辑且不产生页面溢出', async ({ page }, testInfo) => {
  await prepare(page)

  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
  ]) {
    await page.setViewportSize(viewport)
    await spaNavigate(page, '/ai/config')
    await expect(page.getByRole('heading', { name: 'AI 任务配置' })).toBeVisible()
    await expect(page.getByText('风险识别规则', { exact: true })).toBeVisible()
    await expect(page.getByText('现场吸烟')).toBeVisible()
    await expect(page.getByText('现场明火')).toBeVisible()
    await expect(page.getByText('50%', { exact: true }).first()).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      ),
    ).toBe(false)
    await testInfo.attach(`ai-risk-rules-${viewport.width}`, {
      body: await page.screenshot({ fullPage: true }),
      contentType: 'image/png',
    })
  }

  const updateRequest = page.waitForRequest(
    (request) =>
      request.method() === 'PUT' && request.url().endsWith('/api/safety/ai/risk-rules/NO_HELMET'),
  )
  await page.getByRole('button', { name: '保存规则' }).first().click()
  expect((await updateRequest).postDataJSON()).toEqual({
    enabled: true,
    confidenceThreshold: 0.7,
    version: 3,
  })
})
