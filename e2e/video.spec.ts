import { expect, test, type Page, type Route } from '@playwright/test'

const cameras = [
  {
    id: 1,
    deviceId: 101,
    deviceCode: 'CAM-001',
    deviceName: '一号门入口摄像头',
    siteId: 1,
    siteName: '滨江智慧工地一期',
    streamKey: 'test1',
    sourceMode: 'MANAGED_RTMP',
    playbackUrl: '/hls/test1/index.m3u8',
    enabledStatus: 'ENABLED',
    streamStatus: 'ONLINE',
    lastCheckedAt: '2026-07-17T15:00:00',
    lastError: null,
    version: 1,
    createdAt: '2026-07-17T09:00:00',
    updatedAt: '2026-07-17T15:00:00',
  },
  {
    id: 2,
    deviceId: 102,
    deviceCode: 'CAM-002',
    deviceName: '材料堆场摄像头',
    siteId: 1,
    siteName: '滨江智慧工地一期',
    streamKey: 'yard',
    sourceMode: 'CUSTOM',
    playbackUrl: '/hls/yard/index.m3u8',
    enabledStatus: 'ENABLED',
    streamStatus: 'OFFLINE',
    lastCheckedAt: '2026-07-17T14:58:00',
    lastError: '播放列表不存在',
    version: 2,
    createdAt: '2026-07-17T09:00:00',
    updatedAt: '2026-07-17T14:58:00',
  },
  {
    id: 3,
    deviceId: 103,
    deviceCode: 'CAM-003',
    deviceName: '塔吊作业区摄像头',
    siteId: 1,
    siteName: '滨江智慧工地一期',
    streamKey: 'tower-crane',
    sourceMode: 'MANAGED_RTMP',
    playbackUrl: '/hls/tower-crane/index.m3u8',
    enabledStatus: 'ENABLED',
    streamStatus: 'ONLINE',
    lastCheckedAt: '2026-07-17T15:01:00',
    lastError: null,
    version: 1,
    createdAt: '2026-07-17T09:00:00',
    updatedAt: '2026-07-17T15:01:00',
  },
  {
    id: 4,
    deviceId: 104,
    deviceCode: 'CAM-004',
    deviceName: '基坑入口摄像头',
    siteId: 1,
    siteName: '滨江智慧工地一期',
    streamKey: 'foundation-pit',
    sourceMode: 'CUSTOM',
    playbackUrl: '/hls/foundation-pit/index.m3u8',
    enabledStatus: 'ENABLED',
    streamStatus: 'ONLINE',
    lastCheckedAt: '2026-07-17T15:02:00',
    lastError: null,
    version: 1,
    createdAt: '2026-07-17T09:00:00',
    updatedAt: '2026-07-17T15:02:00',
  },
]

const menus = [
  {
    id: 100,
    menuName: '视频监控',
    menuType: 'DIRECTORY',
    routePath: '/video',
    icon: 'Cctv',
    sortOrder: 1,
    visible: true,
    status: 'ENABLED',
    cacheable: false,
    children: [
      {
        id: 101,
        parentId: 100,
        menuName: '摄像头配置',
        menuType: 'MENU',
        routeName: 'CameraStreamManagement',
        routePath: '/video/cameras',
        componentPath: 'video/cameras/index',
        permissionCode: 'safety:camera:list',
        sortOrder: 1,
        visible: true,
        status: 'ENABLED',
        cacheable: false,
        children: [],
      },
      {
        id: 102,
        parentId: 100,
        menuName: '实时监控',
        menuType: 'MENU',
        routeName: 'VideoMonitor',
        routePath: '/video/monitor',
        componentPath: 'video/monitor/index',
        permissionCode: 'safety:monitor:view',
        sortOrder: 2,
        visible: true,
        status: 'ENABLED',
        cacheable: false,
        children: [],
      },
    ],
  },
]

function success(data: unknown) {
  return { code: 0, message: '操作成功', data, traceId: 'e2e-video' }
}

async function spaNavigate(page: Page, path: string) {
  await page.evaluate((nextPath) => {
    window.history.pushState({}, '', nextPath)
    window.dispatchEvent(new PopStateEvent('popstate'))
  }, path)
}

async function fulfillApi(route: Route) {
  const { pathname } = new URL(route.request().url())
  if (pathname === '/api/auth/me') {
    return route.fulfill({
      json: success({
        id: 1,
        username: 'admin',
        realName: '测试管理员',
        email: 'admin@example.com',
        roles: ['SUPER_ADMIN'],
        permissions: [
          'safety:camera:list',
          'safety:camera:create',
          'safety:camera:update',
          'safety:camera:check',
          'safety:monitor:view',
          'safety:evidence:list',
        ],
        createdAt: '2026-07-17T09:00:00',
      }),
    })
  }
  if (pathname === '/api/system/menus/current') return route.fulfill({ json: success(menus) })
  if (pathname === '/api/safety/media/config') {
    return route.fulfill({
      json: success({ publishServerUrl: 'rtmp://media.example.com:1935/live' }),
    })
  }
  if (pathname === '/api/safety/cameras') {
    return route.fulfill({
      json: success({ records: cameras, total: cameras.length, page: 1, size: 200 }),
    })
  }
  if (pathname === '/api/safety/ai/tasks') return route.fulfill({ json: success([]) })
  if (pathname === '/api/safety/evidence') {
    return route.fulfill({
      json: success({
        records: [
          {
            id: 41,
            inferenceRecordId: 31,
            inferenceId: 'inference-video-41',
            cameraId: 1,
            deviceId: 101,
            deviceCode: 'CAM-001',
            deviceName: '一号门入口摄像头',
            siteId: 1,
            siteName: '滨江智慧工地一期',
            riskType: 'SMOKING',
            confidence: 0.93,
            targetCount: 1,
            modelVersion: 'ppe-v1+cigarette-v1+fire-v1',
            status: 'PENDING_REVIEW',
            detectedAt: '2026-07-21T10:00:42',
            occurrenceCount: 12,
            firstDetectedAt: '2026-07-21T10:00:00',
            lastDetectedAt: '2026-07-21T10:00:42',
            activityStatus: 'ACTIVE',
            subjectKind: 'PERSON',
            snapshots: [],
            originalImage: {
              variant: 'ORIGINAL',
              url: '/api/safety/evidence/41/image',
              sha256: 'a'.repeat(64),
              contentType: 'image/jpeg',
              sizeBytes: 399169,
              width: 655,
              height: 375,
            },
            boundingBoxes: [],
            version: 1,
            createdAt: '2026-07-21T10:00:00',
            updatedAt: '2026-07-21T10:00:42',
          },
        ],
        total: 1,
        page: 1,
        size: 6,
      }),
    })
  }
  const playbackMatch = pathname.match(/^\/api\/safety\/cameras\/(\d+)\/playback$/)
  if (playbackMatch) {
    const cameraId = Number(playbackMatch[1])
    const camera = cameras.find((item) => item.id === cameraId)
    if (!camera) return route.fulfill({ status: 404, json: success(null) })
    return route.fulfill({
      json: success({
        cameraId: camera.id,
        cameraName: camera.deviceName,
        siteId: camera.siteId,
        siteName: camera.siteName,
        playbackUrl: camera.playbackUrl,
        enabledStatus: camera.enabledStatus,
        streamStatus: camera.streamStatus,
      }),
    })
  }
  if (pathname === '/api/resources/sites/options') {
    return route.fulfill({ json: success([{ id: 1, code: 'SITE-001', name: '滨江智慧工地一期' }]) })
  }
  if (pathname === '/api/resources/device-types/options') {
    return route.fulfill({ json: success([{ id: 1, code: 'CAMERA', name: '视频摄像头' }]) })
  }
  if (pathname === '/api/resources/devices') {
    return route.fulfill({
      json: success({
        records: cameras.map((camera) => ({
          id: camera.deviceId,
          deviceCode: camera.deviceCode,
          deviceName: camera.deviceName,
          siteId: camera.siteId,
          siteName: camera.siteName,
          deviceTypeId: 1,
          deviceTypeName: '视频摄像头',
          enabledStatus: 'ENABLED',
          onlineStatus: camera.streamStatus,
          createdAt: camera.createdAt,
        })),
        total: cameras.length,
        page: 1,
        size: 200,
      }),
    })
  }
  return route.fulfill({ status: 404, json: success(null) })
}

async function prepare(page: Page) {
  const playbackRequests: string[] = []
  await page.addInitScript(() => sessionStorage.setItem('buildsafe_access_token', 'e2e-token'))
  await page.route(
    (url) => url.pathname.startsWith('/api/'),
    async (route) => {
      const pathname = new URL(route.request().url()).pathname
      if (/^\/api\/safety\/cameras\/\d+\/playback$/.test(pathname)) playbackRequests.push(pathname)
      await fulfillApi(route)
    },
  )
  await page.route('**/hls/**', (route) => route.fulfill({ status: 404, body: '未启动' }))
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: '综合首页' })).toBeVisible()
  await expect(page.locator('.el-message')).toHaveCount(0, { timeout: 5000 })
  return { playbackRequests }
}

test('视频页面在目标桌面宽度保持稳定布局', async ({ page }, testInfo) => {
  await prepare(page)

  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
    { width: 1024, height: 768 },
  ]) {
    await page.setViewportSize(viewport)
    await spaNavigate(page, '/video/monitor')
    await expect(page).not.toHaveTitle('页面不存在 - 建筑安全智能监控平台')
    await expect(page.getByRole('heading', { name: '视频监控' })).toBeVisible()
    await expect(page.getByText('一号门入口摄像头').first()).toBeVisible()
    await page.getByText('四宫格', { exact: true }).click()
    await expect(page.locator('.camera-grid')).toHaveAttribute('data-mode', '4')
    await expect(page.locator('.camera-tile')).toHaveCount(4)

    const layout = await page.evaluate(() => {
      const left = document.querySelector('.camera-panel')?.getBoundingClientRect()
      const center = document.querySelector('.video-stage')?.getBoundingClientRect()
      const right = document.querySelector('.ai-panel')?.getBoundingClientRect()
      return {
        pageOverflows:
          document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        ordered: Boolean(
          left && center && right && left.right <= center.left && center.right <= right.left,
        ),
        aiReflowed: Boolean(
          left && center && right && left.right <= center.left && right.top >= center.bottom,
        ),
      }
    })

    expect(layout.pageOverflows).toBe(false)
    expect(viewport.width >= 1200 ? layout.ordered : layout.aiReflowed).toBe(true)

    if (viewport.width === 1440 || viewport.width === 1024) {
      await testInfo.attach(`video-monitor-four-grid-${viewport.width}`, {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png',
      })
    }
  }

  await spaNavigate(page, '/video/cameras')
  await expect(page.getByRole('heading', { name: '摄像头配置' })).toBeVisible()
  await expect(page.getByText('HLS 播放路径')).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    ),
  ).toBe(false)

  await spaNavigate(page, '/video/not-a-real-page')
  await expect(page.getByRole('heading', { name: '页面不存在' })).toBeVisible()
})

test('四宫格按活动画面切换并避免重复分配', async ({ page }) => {
  const { playbackRequests } = await prepare(page)
  await spaNavigate(page, '/video/monitor')
  await expect(page.locator('[data-slot-id="0"]')).toContainText('一号门入口摄像头')
  await page.getByText('四宫格', { exact: true }).click()

  await page.locator('[data-slot-id="1"]').click()
  await page.locator('.camera-item').filter({ hasText: '材料堆场摄像头' }).click()
  await expect(page.locator('[data-slot-id="1"]')).toContainText('材料堆场摄像头')
  await expect(page.locator('[data-slot-id="1"]')).toHaveAttribute('aria-pressed', 'true')
  expect(playbackRequests).toContain('/api/safety/cameras/2/playback')

  const requestCount = playbackRequests.length
  await page.locator('[data-slot-id="2"]').click()
  await page.locator('.camera-item').filter({ hasText: '材料堆场摄像头' }).click()
  await expect(page.locator('[data-slot-id="1"]')).toHaveAttribute('aria-pressed', 'true')
  expect(playbackRequests).toHaveLength(requestCount)

  await page.getByText('单画面', { exact: true }).click()
  await expect(page.locator('.camera-tile')).toHaveCount(1)
  await expect(page.locator('[data-slot-id="0"]')).toContainText('材料堆场摄像头')
})
