import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cameraApi } from '@/api/safety/camera'
import router from '@/router'
import { installDynamicRoutes, removeDynamicRoutes } from '@/router/dynamicRoutes'
import type { MenuItem } from '@/types/api'

const requestMock = vi.hoisted(() => ({
  get: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  post: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  put: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}))

vi.mock('@/api/request', () => ({ default: requestMock }))

function menu(overrides: Partial<MenuItem>): MenuItem {
  return {
    id: 1,
    menuName: '视频监控',
    menuType: 'MENU',
    routeName: 'VideoMonitor',
    routePath: '/video/monitor',
    componentPath: 'video/monitor/index',
    permissionCode: 'safety:monitor:view',
    sortOrder: 1,
    visible: true,
    status: 'ENABLED',
    cacheable: false,
    children: [],
    ...overrides,
  }
}

describe('视频监控前端基础', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    removeDynamicRoutes()
  })

  it('updates a camera with its optimistic-lock version', async () => {
    requestMock.put.mockResolvedValue({ id: 8 })
    const payload = {
      deviceId: 21,
      streamKey: 'test1',
      enabledStatus: 'ENABLED' as const,
      version: 4,
    }

    await cameraApi.update(8, payload)

    expect(requestMock.put).toHaveBeenCalledWith('/api/safety/cameras/8', payload)
  })

  it('requests playback from the relative safety endpoint', async () => {
    requestMock.get.mockResolvedValue({ playbackUrl: '/hls/test1/index.m3u8' })

    await cameraApi.playback(8)

    expect(requestMock.get).toHaveBeenCalledWith('/api/safety/cameras/8/playback')
  })

  it('installs both backend-provided video component paths', () => {
    installDynamicRoutes([
      menu({
        id: 10,
        menuName: '摄像头配置',
        routeName: 'CameraStreamManagement',
        routePath: '/video/cameras',
        componentPath: 'video/cameras/index',
        permissionCode: 'safety:camera:list',
      }),
      menu({ id: 11 }),
    ])

    expect(router.hasRoute('CameraStreamManagement')).toBe(true)
    expect(router.hasRoute('VideoMonitor')).toBe(true)
  })
})
