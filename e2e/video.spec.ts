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
    playbackUrl: '/hls/yard/index.m3u8',
    enabledStatus: 'ENABLED',
    streamStatus: 'OFFLINE',
    lastCheckedAt: '2026-07-17T14:58:00',
    lastError: '播放列表不存在',
    version: 2,
    createdAt: '2026-07-17T09:00:00',
    updatedAt: '2026-07-17T14:58:00',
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
  return { code: 0, message: 'success', data, traceId: 'e2e-video' }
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
        ],
        createdAt: '2026-07-17T09:00:00',
      }),
    })
  }
  if (pathname === '/api/system/menus/current') return route.fulfill({ json: success(menus) })
  if (pathname === '/api/safety/cameras') {
    return route.fulfill({
      json: success({ records: cameras, total: cameras.length, page: 1, size: 200 }),
    })
  }
  if (pathname === '/api/safety/cameras/1/playback') {
    return route.fulfill({
      json: success({
        cameraId: 1,
        cameraName: cameras[0]?.deviceName,
        siteId: 1,
        siteName: cameras[0]?.siteName,
        playbackUrl: '/hls/test1/index.m3u8',
        enabledStatus: 'ENABLED',
        streamStatus: 'ONLINE',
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
  await page.addInitScript(() => sessionStorage.setItem('buildsafe_access_token', 'e2e-token'))
  await page.route('**/api/**', fulfillApi)
  await page.route('**/hls/**', (route) => route.fulfill({ status: 404, body: 'not running' }))
}

test('视频页面在目标桌面宽度保持稳定布局', async ({ page }) => {
  await prepare(page)

  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 1440, height: 900 },
    { width: 1366, height: 768 },
    { width: 1024, height: 768 },
  ]) {
    await page.setViewportSize(viewport)
    await page.goto('/video/monitor')
    await expect(page).not.toHaveTitle('页面不存在 - 建筑安全智能监控平台')
    await expect(page.getByRole('heading', { name: '视频监控' })).toBeVisible()
    await expect(page.getByText('一号门入口摄像头').first()).toBeVisible()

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
  }

  await page.goto('/video/cameras')
  await expect(page.getByRole('heading', { name: '摄像头配置' })).toBeVisible()
  await expect(page.getByText('HLS 播放路径')).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    ),
  ).toBe(false)

  await page.goto('/video/not-a-real-page')
  await expect(page.getByRole('heading', { name: '页面不存在' })).toBeVisible()
})
