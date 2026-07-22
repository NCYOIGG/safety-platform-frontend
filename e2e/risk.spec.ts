import { createHash } from 'node:crypto'
import { expect, test, type Page, type Route } from '@playwright/test'

function createNeutralEvidenceImage() {
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="655" height="375" viewBox="0 0 655 375">',
    '<rect width="655" height="375" fill="#dbe4ee"/>',
    '<rect x="36" y="30" width="583" height="315" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/>',
    '<path d="M72 294h511M112 294V151h148v143M284 294V96h92v198M400 294V178h143v116" fill="none" stroke="#64748b" stroke-width="8"/>',
    '<path d="M85 130h188M270 75h120M389 157h165" stroke="#1677ff" stroke-width="10"/>',
    '</svg>',
  ].join('')
  return Buffer.from(svg, 'utf8')
}

const fixtureImage = createNeutralEvidenceImage()
const fixtureImageContentType = 'image/svg+xml'
const fixtureImageSha256 = createHash('sha256').update(fixtureImage).digest('hex')

function evidenceImage(variant: 'ORIGINAL' | 'ANNOTATED', url: string) {
  return {
    variant,
    url,
    sha256: fixtureImageSha256,
    contentType: fixtureImageContentType,
    sizeBytes: fixtureImage.byteLength,
    width: 655,
    height: 375,
  }
}

function success(data: unknown) {
  return { code: 0, message: '操作成功', data, traceId: 'e2e-risk' }
}

async function spaNavigate(page: Page, path: string) {
  await page.evaluate((nextPath) => {
    window.history.pushState({}, '', nextPath)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

function menus() {
  return [
    {
      id: 15,
      menuName: '风险管理',
      menuType: 'DIRECTORY',
      routeName: 'RiskManagement',
      routePath: '/risk',
      icon: 'ShieldAlert',
      sortOrder: 6,
      visible: true,
      status: 'ENABLED',
      cacheable: false,
      children: [
        {
          id: 16,
          parentId: 15,
          menuName: '风险证据',
          menuType: 'MENU',
          routeName: 'RiskEvidence',
          routePath: '/risk/evidence',
          componentPath: 'risk/evidence/index',
          permissionCode: 'safety:evidence:list',
          sortOrder: 1,
          visible: true,
          status: 'ENABLED',
          cacheable: true,
          children: [],
        },
      ],
    },
    {
      id: 17,
      menuName: '风险报警',
      menuType: 'MENU',
      routeName: 'RiskAlarms',
      routePath: '/alarms',
      componentPath: 'alarms/index',
      permissionCode: 'safety:alarm:list',
      icon: 'BellRing',
      sortOrder: 7,
      visible: true,
      status: 'ENABLED',
      cacheable: true,
      children: [],
    },
  ]
}

async function prepare(page: Page) {
  let evidenceStatus: 'PENDING_REVIEW' | 'CONFIRMED' = 'PENDING_REVIEW'
  let evidenceVersion = 0
  let alarmStatus: 'OPEN' | 'ACKNOWLEDGED' | 'CLOSED' = 'OPEN'
  let alarmVersion = 0
  const alarmEvents: Array<Record<string, unknown>> = [
    {
      eventId: 'event-open',
      evidenceId: 41,
      eventType: 'OPENED',
      previousStatus: null,
      currentStatus: 'OPEN',
      targetCount: 1,
      confidence: 0.97,
      actorId: 1,
      message: '已根据确认的证据 41 创建报警',
      occurredAt: '2026-07-21T10:02:00',
    },
  ]

  const camera = {
    id: 7,
    deviceId: 21,
    deviceCode: 'CAM-001',
    deviceName: '一号门入口摄像头',
    siteId: 1,
    siteName: '滨江智慧工地一期',
    streamKey: 'test1',
    sourceMode: 'MANAGED_RTMP',
    playbackUrl: '/hls/test1/index.m3u8',
    enabledStatus: 'ENABLED',
    streamStatus: 'ONLINE',
    version: 1,
    createdAt: '2026-07-21T09:00:00',
    updatedAt: '2026-07-21T10:00:00',
  }

  const evidence = () => ({
    id: 41,
    inferenceRecordId: 31,
    inferenceId: 'inference-e2e-41',
    cameraId: 7,
    deviceId: 21,
    deviceCode: camera.deviceCode,
    deviceName: camera.deviceName,
    siteId: 1,
    siteName: camera.siteName,
    riskType: 'NO_MASK',
    confidence: 0.97,
    targetCount: 1,
    modelVersion: 'mock-ai-2026.07.21',
    status: evidenceStatus,
    detectedAt: '2026-07-21T10:00:42',
    occurrenceCount: 12,
    firstDetectedAt: '2026-07-21T10:00:00',
    lastDetectedAt: '2026-07-21T10:00:42',
    activityStatus: 'ACTIVE',
    subjectKind: 'PERSON',
    snapshots: [
      {
        snapshotType: 'FIRST',
        detectedAt: '2026-07-21T10:00:00',
        confidence: 0.88,
        originalImage: evidenceImage(
          'ORIGINAL',
          '/api/safety/evidence/41/image?variant=ORIGINAL&snapshot=FIRST',
        ),
        annotatedImage: evidenceImage(
          'ANNOTATED',
          '/api/safety/evidence/41/image?variant=ANNOTATED&snapshot=FIRST',
        ),
        boundingBoxes: [
          { order: 0, confidence: 0.88, x: 0.56, y: 0.38, width: 0.315, height: 0.6 },
        ],
      },
      {
        snapshotType: 'BEST',
        detectedAt: '2026-07-21T10:00:20',
        confidence: 0.97,
        originalImage: evidenceImage(
          'ORIGINAL',
          '/api/safety/evidence/41/image?variant=ORIGINAL&snapshot=BEST',
        ),
        annotatedImage: evidenceImage(
          'ANNOTATED',
          '/api/safety/evidence/41/image?variant=ANNOTATED&snapshot=BEST',
        ),
        boundingBoxes: [
          { order: 0, confidence: 0.97, x: 0.56, y: 0.38, width: 0.315, height: 0.6 },
        ],
      },
      {
        snapshotType: 'LATEST',
        detectedAt: '2026-07-21T10:00:42',
        confidence: 0.91,
        originalImage: evidenceImage(
          'ORIGINAL',
          '/api/safety/evidence/41/image?variant=ORIGINAL&snapshot=LATEST',
        ),
        annotatedImage: evidenceImage(
          'ANNOTATED',
          '/api/safety/evidence/41/image?variant=ANNOTATED&snapshot=LATEST',
        ),
        boundingBoxes: [
          { order: 0, confidence: 0.91, x: 0.56, y: 0.38, width: 0.315, height: 0.6 },
        ],
      },
    ],
    originalImage: evidenceImage('ORIGINAL', '/api/safety/evidence/41/image?variant=ORIGINAL'),
    annotatedImage: evidenceImage('ANNOTATED', '/api/safety/evidence/41/image?variant=ANNOTATED'),
    boundingBoxes: [{ order: 0, confidence: 0.97, x: 0.56, y: 0.38, width: 0.315, height: 0.6 }],
    reviewedBy: evidenceStatus === 'CONFIRMED' ? 1 : null,
    reviewedAt: evidenceStatus === 'CONFIRMED' ? '2026-07-21T10:02:00' : null,
    reviewComment: evidenceStatus === 'CONFIRMED' ? '现场确认人员未佩戴口罩' : null,
    version: evidenceVersion,
    createdAt: '2026-07-21T10:00:01',
    updatedAt: '2026-07-21T10:02:00',
  })

  const alarm = () => ({
    id: 51,
    cameraId: 7,
    deviceId: 21,
    deviceCode: camera.deviceCode,
    deviceName: camera.deviceName,
    siteId: 1,
    siteName: camera.siteName,
    riskType: 'NO_MASK',
    status: alarmStatus,
    highestConfidence: 0.97,
    maxTargetCount: 1,
    mergeCount: 1,
    firstDetectedAt: '2026-07-21T10:00:00',
    lastDetectedAt: '2026-07-21T10:00:00',
    acknowledgedBy: alarmStatus !== 'OPEN' ? 1 : null,
    acknowledgedAt: alarmStatus !== 'OPEN' ? '2026-07-21T10:05:00' : null,
    closedBy: alarmStatus === 'CLOSED' ? 1 : null,
    closedAt: alarmStatus === 'CLOSED' ? '2026-07-21T10:08:00' : null,
    evidenceIds: [41],
    events: alarmEvents,
    version: alarmVersion,
    createdAt: '2026-07-21T10:02:00',
    updatedAt: '2026-07-21T10:08:00',
  })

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
            permissions: [
              'safety:evidence:list',
              'safety:evidence:review',
              'safety:alarm:list',
              'safety:alarm:handle',
            ],
            createdAt: '2026-07-21T09:00:00',
          }),
        })
      }
      if (pathname === '/api/system/menus/current') return route.fulfill({ json: success(menus()) })
      if (pathname === '/api/resources/sites/options') {
        return route.fulfill({
          json: success([{ id: 1, code: 'SITE-001', name: camera.siteName }]),
        })
      }
      if (pathname === '/api/safety/cameras') {
        return route.fulfill({ json: success({ records: [camera], total: 1, page: 1, size: 200 }) })
      }
      if (pathname === '/api/safety/evidence' && request.method() === 'GET') {
        return route.fulfill({
          json: success({ records: [evidence()], total: 1, page: 1, size: 20 }),
        })
      }
      if (pathname === '/api/safety/evidence/41/image') {
        return route.fulfill({
          status: 200,
          contentType: fixtureImageContentType,
          body: fixtureImage,
        })
      }
      if (pathname === '/api/safety/evidence/41/review') {
        evidenceStatus = 'CONFIRMED'
        evidenceVersion += 1
        return route.fulfill({ json: success({ evidence: evidence(), alarmId: 51 }) })
      }
      if (pathname === '/api/safety/evidence/41')
        return route.fulfill({ json: success(evidence()) })
      if (pathname === '/api/safety/alarms' && request.method() === 'GET') {
        return route.fulfill({ json: success({ records: [alarm()], total: 1, page: 1, size: 20 }) })
      }
      if (pathname === '/api/safety/alarms/51/acknowledge') {
        alarmStatus = 'ACKNOWLEDGED'
        alarmVersion += 1
        alarmEvents.push({
          eventId: 'event-ack',
          eventType: 'ACKNOWLEDGED',
          previousStatus: 'OPEN',
          currentStatus: 'ACKNOWLEDGED',
          actorId: 1,
          message: '报警已确认',
          occurredAt: '2026-07-21T10:05:00',
        })
        return route.fulfill({ json: success(alarm()) })
      }
      if (pathname === '/api/safety/alarms/51/close') {
        alarmStatus = 'CLOSED'
        alarmVersion += 1
        alarmEvents.push({
          eventId: 'event-close',
          eventType: 'CLOSED',
          previousStatus: 'ACKNOWLEDGED',
          currentStatus: 'CLOSED',
          actorId: 1,
          message: '报警已关闭',
          occurredAt: '2026-07-21T10:08:00',
        })
        return route.fulfill({ json: success(alarm()) })
      }
      if (pathname === '/api/safety/alarms/51') return route.fulfill({ json: success(alarm()) })
      return route.fulfill({ status: 404, json: success(null) })
    },
  )
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: '综合首页' })).toBeVisible()
  await expect(page.locator('.el-message')).toHaveCount(0, { timeout: 5000 })
}

test('风险证据复核和报警处理形成完整闭环', async ({ page }, testInfo) => {
  await prepare(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await spaNavigate(page, '/risk/evidence')

  await expect(page.getByRole('heading', { name: '风险证据' })).toBeVisible()
  await expect(page.getByText('未佩戴口罩').first()).toBeVisible()
  await page.getByRole('button', { name: '详情' }).click()
  const evidenceDrawer = page.locator('.el-drawer').filter({ hasText: '风险事件详情' })
  await expect(evidenceDrawer.locator('img')).toHaveAttribute('src', /^blob:/)
  await expect(evidenceDrawer.locator('.target-box')).toHaveCount(1)
  await expect(evidenceDrawer.getByText('命中次数')).toBeVisible()
  await expect(evidenceDrawer.getByText('12', { exact: true })).toBeVisible()
  await evidenceDrawer.getByText('首帧', { exact: true }).click()
  await expect(
    evidenceDrawer.locator('.el-segmented__item.is-selected').filter({ hasText: '首帧' }),
  ).toBeVisible()
  await testInfo.attach('risk-event-detail-1440', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  })
  await evidenceDrawer.getByPlaceholder('填写现场核实情况或判断依据').fill('现场确认人员未佩戴口罩')
  await evidenceDrawer.getByRole('button', { name: '确认风险' }).click()
  await page.locator('.el-message-box').getByRole('button', { name: '确认风险' }).click()
  await expect(evidenceDrawer.getByText('已确认').first()).toBeVisible()

  await spaNavigate(page, '/alarms')
  await expect(page.getByText('未佩戴口罩').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: '风险报警' })).toBeVisible()
  await page.getByRole('button', { name: '详情' }).click()
  const alarmDrawer = page.locator('.el-drawer').filter({ hasText: '风险报警详情' })
  await expect(alarmDrawer.getByText('证据 #41')).toBeVisible()
  await alarmDrawer.getByRole('button', { name: '确认报警' }).click()
  await page.getByPlaceholder('可填写现场处置情况').fill('已通知现场负责人')
  await page.locator('.el-message-box').getByRole('button', { name: '确认报警' }).click()
  await expect(alarmDrawer.getByText('已确认').first()).toBeVisible()
  await alarmDrawer.getByRole('button', { name: '关闭报警' }).click()
  await page.getByPlaceholder('可填写现场处置情况').fill('隐患已消除')
  await page.locator('.el-message-box').getByRole('button', { name: '关闭报警' }).click()
  await expect(alarmDrawer.getByText('已关闭').first()).toBeVisible()
  await expect(page.locator('.el-message')).toHaveCount(0, { timeout: 5000 })

  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    ),
  ).toBe(false)
  await testInfo.attach('risk-closed-loop-1440', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  })
})

test('风险页面在常用桌面和窄屏尺寸下不产生页面级横向溢出', async ({ page }) => {
  await prepare(page)
  const viewports = [
    { width: 1920, height: 1080 },
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
    { width: 1024, height: 768 },
  ]
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    for (const path of ['/risk/evidence', '/alarms']) {
      await spaNavigate(page, path)
      await expect(
        page.getByRole('heading', { name: path === '/risk/evidence' ? '风险证据' : '风险报警' }),
      ).toBeVisible()
      const layout = await page.evaluate(() => ({
        pageOverflows:
          document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        scrollWidth: document.documentElement.scrollWidth,
        offenders: [...document.querySelectorAll<HTMLElement>('body *')]
          .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1)
          .slice(0, 5)
          .map((element) => `${element.tagName}.${element.className}`),
      }))
      expect(
        layout.pageOverflows,
        `${path} 在 ${viewport.width}x${viewport.height} 下不应横向溢出：${JSON.stringify(layout)}`,
      ).toBe(false)
    }
  }
})
