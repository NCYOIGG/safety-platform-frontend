import { expect, test, type Page, type Route } from '@playwright/test'

function success(data: unknown) {
  return { code: 0, message: '操作成功', data, traceId: 'e2e-tower-crane' }
}

function pageResult(records: unknown[]) {
  return { records, total: records.length, page: 1, size: 100 }
}

const telemetry = {
  deviceId: 1,
  siteId: 1,
  deviceCode: 'DEV-TC-001',
  deviceTypeCode: 'TOWER_CRANE',
  messageId: 'e2e-tower-crane-1',
  sequenceNo: 101,
  deviceTimestamp: '2026-07-20T12:00:00',
  receivedAt: '2026-07-20T12:00:01',
  quality: 'VALID',
  source: 'TCP',
  payload: {
    LOAD_TON: 5.6,
    MOMENT_TON_M: 168,
    HEIGHT_M: 80,
    RADIUS_M: 30,
    ROTATION_DEG: 72,
    WIND_SPEED_MPS: 4.2,
    TILT_DEG: 0.3,
  },
}

async function prepare(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('buildsafe_access_token', 'e2e-token'))
  await page.route('**/api/**', async (route: Route) => {
    const { pathname } = new URL(route.request().url())
    if (!pathname.startsWith('/api/')) return route.continue()
    if (pathname === '/api/auth/me') {
      return route.fulfill({
        json: success({
          id: 1,
          username: 'admin',
          realName: '测试管理员',
          email: 'admin@example.com',
          roles: ['SUPER_ADMIN'],
          permissions: ['resource:device:list'],
          createdAt: '2026-07-20T08:00:00',
        }),
      })
    }
    if (pathname === '/api/system/menus/current') return route.fulfill({ json: success([]) })
    if (pathname === '/api/resources/sites/options') {
      return route.fulfill({ json: success([{ id: 1, code: 'SITE-001', name: '测试工地' }]) })
    }
    if (pathname === '/api/resources/device-types/options') {
      return route.fulfill({ json: success([{ id: 1, code: 'TOWER_CRANE', name: '塔吊' }]) })
    }
    if (pathname === '/api/resources/monitoring/device-types/TOWER_CRANE/metrics') {
      return route.fulfill({
        json: success([
          { code: 'LOAD_TON', displayName: '当前载重', valueType: 'DECIMAL', unit: 't', minValue: 0, maxValue: 100, scale: 2, required: true, allowedValues: [] },
          { code: 'MOMENT_TON_M', displayName: '载重力矩', valueType: 'DECIMAL', unit: 't.m', minValue: 0, maxValue: 500, scale: 2, required: true, allowedValues: [] },
          { code: 'HEIGHT_M', displayName: '吊钩高度', valueType: 'DECIMAL', unit: 'm', minValue: -10, maxValue: 300, scale: 2, required: true, allowedValues: [] },
          { code: 'RADIUS_M', displayName: '工作幅度', valueType: 'DECIMAL', unit: 'm', minValue: 0, maxValue: 80, scale: 2, required: true, allowedValues: [] },
          { code: 'ROTATION_DEG', displayName: '回转角度', valueType: 'DECIMAL', unit: 'deg', minValue: 0, maxValue: 360, scale: 2, required: true, allowedValues: [] },
          { code: 'WIND_SPEED_MPS', displayName: '现场风速', valueType: 'DECIMAL', unit: 'm/s', minValue: 0, maxValue: 60, scale: 2, required: true, allowedValues: [] },
          { code: 'TILT_DEG', displayName: '塔身倾角', valueType: 'DECIMAL', unit: 'deg', minValue: -15, maxValue: 15, scale: 2, required: true, allowedValues: [] },
        ]),
      })
    }
    if (pathname === '/api/resources/devices') {
      return route.fulfill({
        json: success(pageResult([{
          id: 1,
          deviceCode: 'DEV-TC-001',
          deviceName: '一号塔吊',
          siteId: 1,
          siteName: '测试工地',
          deviceTypeId: 1,
          deviceTypeName: '塔吊',
          installLocation: '一号楼北侧',
          enabledStatus: 'ENABLED',
          onlineStatus: 'ONLINE',
          createdAt: '2026-07-20T08:00:00',
        }])),
      })
    }
    if (pathname === '/api/resources/monitoring/devices/1/realtime') {
      return route.fulfill({
        json: success({
          deviceId: 1,
          deviceCode: 'DEV-TC-001',
          deviceName: '一号塔吊',
          siteId: 1,
          siteName: '测试工地',
          deviceTypeCode: 'TOWER_CRANE',
          deviceTypeName: '塔吊',
          enabledStatus: 'ENABLED',
          onlineStatus: 'ONLINE',
          connectionIp: '127.0.0.1',
          connectedAt: '2026-07-20T11:59:00',
          lastHeartbeatAt: '2026-07-20T12:00:01',
          lastDataAt: '2026-07-20T12:00:01',
          latestTelemetry: telemetry,
        }),
      })
    }
    if (pathname === '/api/resources/devices/1/telemetry/history') {
      return route.fulfill({ json: success(pageResult([telemetry])) })
    }
    if (pathname === '/api/resources/device-threshold-rules') {
      return route.fulfill({ json: success([]) })
    }
    if (pathname === '/api/resources/device-alarms') {
      return route.fulfill({ json: success(pageResult([])) })
    }
    if (pathname === '/api/resources/monitoring/devices/1/connection-events') {
      return route.fulfill({ json: success(pageResult([])) })
    }
    if (pathname === '/api/resources/device-commands') {
      return route.fulfill({ json: success(pageResult([])) })
    }
    return route.fulfill({ status: 404, json: { message: `Unhandled E2E route: ${pathname}` } })
  })
}

async function expectRenderedCanvas(page: Page, artifactPath: string) {
  const canvas = page.locator('canvas[data-testid="tower-crane-canvas"]')
  await expect(canvas).toHaveAttribute('data-rig-ready', 'true', { timeout: 20_000 })
  const bounds = await canvas.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    return { left: rect.left, right: rect.right, width: rect.width, height: rect.height }
  })
  const viewport = page.viewportSize()!
  expect(bounds.width).toBeGreaterThan(280)
  expect(bounds.height).toBeGreaterThan(300)
  expect(bounds.height).toBeLessThan(500)
  expect(bounds.left).toBeGreaterThanOrEqual(0)
  expect(bounds.right).toBeLessThanOrEqual(viewport.width)
  const composedFrame = await page.screenshot({ path: artifactPath })
  expect(composedFrame.byteLength).toBeGreaterThan(10_000)
}

test('塔吊监测加载遥测驱动的非空3D模型', async ({ page }) => {
  await prepare(page)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/monitoring/tower-cranes')

  await expect(page.getByText('实时遥测驱动')).toBeVisible()
  await expect(page.getByRole('button', { name: /回转角度 ROTATION_DEG 72\.00deg/ })).toBeVisible()
  await expectRenderedCanvas(page, 'test-results/tower-crane-canvas-desktop.png')
  await page.screenshot({ path: 'test-results/tower-crane-monitor-desktop.png', fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  const viewer = page.locator('.tower-live')
  await viewer.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(300)
  await expect(viewer).toBeVisible()
  await expectRenderedCanvas(page, 'test-results/tower-crane-canvas-mobile.png')
  await page.screenshot({ path: 'test-results/tower-crane-monitor-mobile.png' })
})
