import { beforeEach, describe, expect, it, vi } from 'vitest'
import router from '@/router'
import { evidenceApi } from '@/api/safety/evidence'
import { alarmApi } from '@/api/safety/alarm'
import { installDynamicRoutes, removeDynamicRoutes } from '@/router/dynamicRoutes'
import { riskTypeLabels } from '@/utils/safetyLabels'
import type { MenuItem } from '@/types/api'

const requestMock = vi.hoisted(() => ({
  get: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
  post: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}))

vi.mock('@/api/request', () => ({ default: requestMock }))

function menu(overrides: Partial<MenuItem>): MenuItem {
  return {
    id: 1,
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
    ...overrides,
  }
}

describe('AI 风险闭环接口与路由', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    removeDynamicRoutes()
  })

  it('按 Blob 响应请求鉴权证据图片', async () => {
    requestMock.get.mockResolvedValue(new Blob(['image']))

    await evidenceApi.image(41, 'ANNOTATED')

    expect(requestMock.get).toHaveBeenCalledWith('/api/safety/evidence/41/image', {
      params: { variant: 'ANNOTATED' },
      responseType: 'blob',
    })
  })

  it('提供包含未佩戴口罩在内的五类中文风险标签', () => {
    expect(riskTypeLabels).toEqual({
      NO_HELMET: '未佩戴安全帽',
      NO_SAFETY_VEST: '未穿反光衣',
      NO_MASK: '未佩戴口罩',
      SMOKING: '现场吸烟',
      OPEN_FLAME: '现场明火',
    })
  })

  it('复核证据时携带乐观锁版本', async () => {
    const payload = { decision: 'CONFIRMED' as const, version: 3, comment: '现场确认' }
    requestMock.post.mockResolvedValue({ alarmId: 8 })

    await evidenceApi.review(41, payload)

    expect(requestMock.post).toHaveBeenCalledWith('/api/safety/evidence/41/review', payload)
  })

  it('报警确认和关闭均携带当前版本', async () => {
    await alarmApi.acknowledge(8, { version: 2, note: '已通知现场' })
    await alarmApi.close(8, { version: 3, note: '隐患已消除' })

    expect(requestMock.post).toHaveBeenNthCalledWith(1, '/api/safety/alarms/8/acknowledge', {
      version: 2,
      note: '已通知现场',
    })
    expect(requestMock.post).toHaveBeenNthCalledWith(2, '/api/safety/alarms/8/close', {
      version: 3,
      note: '隐患已消除',
    })
  })

  it('注册风险证据和报警动态页面', () => {
    installDynamicRoutes([
      menu({}),
      menu({
        id: 2,
        menuName: '风险报警',
        routeName: 'RiskAlarms',
        routePath: '/alarms',
        componentPath: 'alarms/index',
        permissionCode: 'safety:alarm:list',
      }),
    ])

    expect(router.hasRoute('RiskEvidence')).toBe(true)
    expect(router.hasRoute('RiskAlarms')).toBe(true)
  })
})
