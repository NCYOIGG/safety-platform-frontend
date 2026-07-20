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

function prediction(riskLevel: 'WARNING' | 'DANGER') {
  const danger = riskLevel === 'DANGER'
  return {
    deviceId: 'DEV-TC-001',
    riskLevel,
    rawRiskLevel: riskLevel,
    probabilities: danger
      ? { SAFE: 0.06, WARNING: 0.18, DANGER: 0.76 }
      : { SAFE: 0.18, WARNING: 0.62, DANGER: 0.2 },
    riskFactors: [{ feature: 'moment_ratio', deviationScore: 2.47, direction: 'HIGH', method: 'STANDARD_SCORE' }],
    modelVersion: 'tower-crane-lstm-contract-v1',
    policyVersion: 'tower-crane-lstm-contract-v1-danger-threshold-v1',
    telemetryContractVersion: 'tower-crane-contract-v1.0',
    dangerThreshold: 0.311311,
    windowStart: '2026-07-20T11:50:00+08:00',
    windowEnd: '2026-07-20T12:00:00+08:00',
    sampleCount: 20,
    samplingIntervalSeconds: 30,
    predictedAt: danger ? '2026-07-20T12:01:00+08:00' : '2026-07-20T12:00:30+08:00',
  }
}

async function prepare(page: Page) {
  let predictionTriggered = false
  let simulatorRunning = false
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
          permissions: ['resource:device:list', 'resource:device:update'],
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
    if (pathname === '/api/resources/device-simulator/status') {
      return route.fulfill({
        json: success({
          available: true,
          state: simulatorRunning ? 'RUNNING' : 'STOPPED',
          processId: simulatorRunning ? 4321 : null,
          deviceCode: simulatorRunning ? 'DEV-TC-001' : null,
          deviceType: 'TOWER_CRANE',
          telemetryMs: 1000,
          message: simulatorRunning ? '模拟器正在产生塔吊遥测数据' : '模拟器当前未运行',
        }),
      })
    }
    if (pathname === '/api/resources/device-simulator/start' && route.request().method() === 'POST') {
      simulatorRunning = true
      return route.fulfill({
        json: success({ available: true, state: 'RUNNING', processId: 4321, deviceCode: 'DEV-TC-001', deviceType: 'TOWER_CRANE', host: '127.0.0.1', port: 9100, telemetryMs: 1000, message: '模拟器正在产生塔吊遥测数据' }),
      })
    }
    if (pathname === '/api/resources/device-simulator/stop' && route.request().method() === 'POST') {
      simulatorRunning = false
      return route.fulfill({
        json: success({ available: true, state: 'STOPPED', deviceType: 'TOWER_CRANE', telemetryMs: 1000, message: '模拟器当前未运行' }),
      })
    }
    if (pathname === '/api/cranes/DEV-TC-001/predictions/history') {
      const result = prediction(predictionTriggered ? 'DANGER' : 'WARNING')
      return route.fulfill({
        json: success(pageResult([{
          predictionId: predictionTriggered ? 2 : 1,
          requestId: predictionTriggered ? 'web-triggered' : 'history-1',
          deviceId: 'DEV-TC-001',
          status: 'SUCCESS',
          prediction: result,
          createdAt: result.predictedAt,
        }])),
      })
    }
    if (pathname === '/api/cranes/DEV-TC-001/predictions/trends') {
      return route.fulfill({
        json: success({
          deviceId: 'DEV-TC-001',
          startTime: '2026-07-19T12:00:00+08:00',
          endTime: '2026-07-20T12:00:00+08:00',
          bucket: 'HOUR',
          points: [{
            bucketStart: '2026-07-20T12:00:00+08:00',
            predictionCount: 1,
            averageSafeProbability: 0.18,
            averageWarningProbability: 0.62,
            averageDangerProbability: 0.2,
            maximumDangerProbability: 0.2,
            dominantRiskLevel: 'WARNING',
          }],
          distribution: { SAFE: 0, WARNING: 1, DANGER: 0, successful: 1, failed: 0, total: 1 },
        }),
      })
    }
    if (pathname === '/api/cranes/DEV-TC-001/predictions/from-telemetry' && route.request().method() === 'POST') {
      predictionTriggered = true
      const result = prediction('DANGER')
      return route.fulfill({
        json: success({ predictionId: 2, requestId: 'web-triggered', reused: false, prediction: result }),
      })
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
  const canvasFrame = await canvas.screenshot({ path: artifactPath })
  const pixels = await page.evaluate(async (dataUrl) => {
    const image = await createImageBitmap(await (await fetch(dataUrl)).blob())
    const probe = document.createElement('canvas')
    probe.width = 64
    probe.height = 64
    const context = probe.getContext('2d')!
    context.drawImage(image, 0, 0, probe.width, probe.height)
    const data = context.getImageData(0, 0, probe.width, probe.height).data
    const colors = new Set<string>()
    let opaquePixels = 0
    for (let index = 0; index < data.length; index += 4) {
      if (data[index + 3]! > 0) opaquePixels++
      colors.add(`${data[index]},${data[index + 1]},${data[index + 2]},${data[index + 3]}`)
    }
    return { opaquePixels, uniqueColors: colors.size }
  }, `data:image/png;base64,${canvasFrame.toString('base64')}`)
  expect(pixels.opaquePixels).toBeGreaterThan(3000)
  expect(pixels.uniqueColors).toBeGreaterThan(20)
  expect(canvasFrame.byteLength).toBeGreaterThan(10_000)
}

test('塔吊监测加载遥测3D模型并展示AI风险预测', async ({ page }) => {
  await prepare(page)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/monitoring/tower-cranes')

  await expect(page.getByText('实时遥测驱动')).toBeVisible()
  await expect(page.getByRole('button', { name: /回转角度 ROTATION_DEG 72\.00deg/ })).toBeVisible()
  await expect(page.getByText('模拟器已停止', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '启动模拟器' }).click()
  await expect(page.getByText('模拟器运行中')).toBeVisible()
  await expect(page.getByRole('button', { name: '停止模拟器' })).toBeVisible()
  const predictionPanel = page.locator('.prediction-section')
  await expect(predictionPanel.getByRole('heading', { name: 'AI 风险预测' })).toBeVisible()
  await expect(predictionPanel.locator('.risk-verdict strong')).toHaveText('预警')
  await expect(predictionPanel.locator('.probability-grid strong').filter({ hasText: '62.0%' })).toBeVisible()
  await expect(predictionPanel.getByText('力矩比')).toBeVisible()
  await predictionPanel.getByRole('button', { name: '立即预测' }).click()
  await expect(predictionPanel.locator('.risk-verdict strong')).toHaveText('危险')
  await expect(predictionPanel.locator('.probability-grid strong').filter({ hasText: '76.0%' })).toBeVisible()
  await expectRenderedCanvas(page, 'test-results/tower-crane-canvas-desktop.png')
  await page.screenshot({ path: 'test-results/tower-crane-monitor-desktop.png', fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  const viewer = page.locator('.tower-live')
  await viewer.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await expect(viewer).toBeVisible()
  await expectRenderedCanvas(page, 'test-results/tower-crane-canvas-mobile.png')
  await page.screenshot({ path: 'test-results/tower-crane-monitor-mobile.png' })
  await predictionPanel.evaluate((element) => element.scrollIntoView({ block: 'start' }))
  await expect(predictionPanel).toBeVisible()
  const predictionBounds = await predictionPanel.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    return { left: rect.left, right: rect.right, width: rect.width }
  })
  expect(predictionBounds.left).toBeGreaterThanOrEqual(0)
  expect(predictionBounds.right).toBeLessThanOrEqual(390)
  expect(predictionBounds.width).toBeGreaterThan(260)
  await expect(predictionPanel.locator('.risk-verdict strong')).toHaveText('危险')
  await page.screenshot({ path: 'test-results/tower-crane-prediction-mobile.png' })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.getByRole('button', { name: '停止模拟器' }).click()
  await expect(page.getByText('模拟器已停止', { exact: true })).toBeVisible()
})
