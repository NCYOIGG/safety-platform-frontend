import { beforeEach, describe, expect, it, vi } from 'vitest'
import { aiTaskApi } from '@/api/safety/aiTask'
import router from '@/router'
import { installDynamicRoutes, removeDynamicRoutes } from '@/router/dynamicRoutes'
import type { MenuItem } from '@/types/api'

const requestMock = vi.hoisted(() => ({
  get: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  post: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  put: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}))

vi.mock('@/api/request', () => ({ default: requestMock }))

describe('AI 任务配置接口与路由', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    removeDynamicRoutes()
  })

  it('使用统一安全业务路径查询和控制任务', async () => {
    requestMock.get.mockResolvedValue([])
    requestMock.post.mockResolvedValue({ cameraId: 7 })

    await aiTaskApi.list()
    await aiTaskApi.detail(7)
    await aiTaskApi.start(7)
    await aiTaskApi.stop(7)

    expect(requestMock.get).toHaveBeenNthCalledWith(1, '/api/safety/ai/tasks')
    expect(requestMock.get).toHaveBeenNthCalledWith(2, '/api/safety/ai/tasks/7')
    expect(requestMock.post).toHaveBeenNthCalledWith(1, '/api/safety/ai/tasks/7/start')
    expect(requestMock.post).toHaveBeenNthCalledWith(2, '/api/safety/ai/tasks/7/stop')
  })

  it('更新参数时携带乐观锁版本', async () => {
    const payload = { frameIntervalSeconds: 5, timeoutMs: 3000, version: 4 }
    requestMock.put.mockResolvedValue({ cameraId: 7, ...payload })

    await aiTaskApi.update(7, payload)

    expect(requestMock.put).toHaveBeenCalledWith('/api/safety/ai/tasks/7', payload)
  })

  it('注册后端菜单提供的 AI 配置页面', () => {
    const menu: MenuItem = {
      id: 40,
      menuName: 'AI 任务配置',
      menuType: 'MENU',
      routeName: 'AiTaskConfig',
      routePath: '/ai/config',
      componentPath: 'ai/config/index',
      permissionCode: 'safety:ai-config:view',
      sortOrder: 1,
      visible: true,
      status: 'ENABLED',
      cacheable: true,
      children: [],
    }

    installDynamicRoutes([menu])

    expect(router.hasRoute('AiTaskConfig')).toBe(true)
  })
})
