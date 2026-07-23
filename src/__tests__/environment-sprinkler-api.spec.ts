import { beforeEach, describe, expect, it, vi } from 'vitest'
import { environmentApi } from '@/api/environment'

const requestMock = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/api/request', () => ({
  default: requestMock,
  tokenStorage: { get: vi.fn() },
}))

describe('environment sprinkler API', () => {
  beforeEach(() => vi.clearAllMocks())

  it('preserves MANUAL_OFF and task records returned by the sprinkler list', async () => {
    requestMock.get.mockResolvedValue([
      {
        config: {
          deviceId: 31,
          deviceName: '东区喷淋设备',
          siteId: 1,
          status: 'MANUAL_OFF',
          autoEnabled: true,
        },
        tasks: [{ id: 8, commandType: 'STOP', status: 'MANUAL_OFF', executedAt: '2026-07-23T09:00:00' }],
      },
    ])

    await expect(environmentApi.sprinklers(1)).resolves.toEqual([
      expect.objectContaining({
        deviceId: 31,
        status: 'MANUAL_OFF',
        tasks: [expect.objectContaining({ id: 8, status: 'MANUAL_OFF' })],
      }),
    ])
    expect(requestMock.get).toHaveBeenCalledWith('/api/resources/environment/sprinklers', { params: { siteId: 1 } })
  })

  it('uses the release-manual endpoint to restore automatic strategy eligibility', async () => {
    requestMock.post.mockResolvedValue(undefined)

    await environmentApi.releaseSprinklerManual(31)

    expect(requestMock.post).toHaveBeenCalledWith('/api/resources/environment/sprinklers/31/release-manual')
  })

  it('requests dashboard statistics with the current site and time range', async () => {
    requestMock.get.mockResolvedValue({ siteId: 1, metrics: [], qualityDistribution: [], dailyQuality: [] })

    await environmentApi.dashboard({ siteId: 1, startAt: '2026-07-17T00:00:00', endAt: '2026-07-23T23:59:59' })

    expect(requestMock.get).toHaveBeenCalledWith('/api/resources/environment/dashboard', {
      params: { siteId: 1, startAt: '2026-07-17T00:00:00', endAt: '2026-07-23T23:59:59' },
    })
  })

  it('requests sprinkler execution tasks for the selected site', async () => {
    requestMock.get.mockResolvedValue([{ id: 9, deviceId: 31, taskType: 'AUTO_STOP_DELAY', status: 'PENDING' }])

    await expect(environmentApi.sprinklerTasks(1)).resolves.toEqual([
      expect.objectContaining({ taskType: 'AUTO_STOP_DELAY', status: 'PENDING' }),
    ])
    expect(requestMock.get).toHaveBeenCalledWith('/api/resources/environment/sprinklers/tasks', { params: { siteId: 1 } })
  })
})
