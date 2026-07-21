import { defineComponent, h, onBeforeUnmount } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CameraGrid from '@/components/CameraGrid/CameraGrid.vue'
import type { CameraGridSlot } from '@/components/CameraGrid/types'
import type { CameraStream, PlaybackInfo } from '@/api/safety/camera'
import VideoMonitorView from '@/views/video/monitor/index.vue'

const cameraApiMock = vi.hoisted(() => ({
  list: vi.fn(),
  playback: vi.fn(),
}))

vi.mock('@/api/safety/camera', () => ({ cameraApi: cameraApiMock }))

const destroyPlayer = vi.fn<(source: string) => void>()
const PlayerStub = defineComponent({
  name: 'HlsPlayer',
  props: { src: { type: String, required: true } },
  setup(props) {
    onBeforeUnmount(() => destroyPlayer(props.src))
    return () => h('div', { class: 'player-stub', 'data-src': props.src })
  },
})

function camera(id: number): CameraStream {
  return {
    id,
    deviceId: 100 + id,
    deviceCode: `CAM-${id}`,
    deviceName: `测试摄像头 ${id}`,
    siteId: 1,
    siteName: '滨江智慧工地一期',
    streamKey: `stream-${id}`,
    sourceMode: 'MANAGED_RTMP',
    playbackUrl: `/hls/stream-${id}/index.m3u8`,
    enabledStatus: 'ENABLED',
    streamStatus: id === 3 ? 'OFFLINE' : 'ONLINE',
    version: 1,
    createdAt: '2026-07-20T09:00:00',
    updatedAt: '2026-07-20T09:00:00',
  }
}

function playback(id: number): PlaybackInfo {
  return {
    cameraId: id,
    cameraName: `测试摄像头 ${id}`,
    siteId: 1,
    siteName: '滨江智慧工地一期',
    playbackUrl: `/hls/stream-${id}/index.m3u8`,
    enabledStatus: 'ENABLED',
    streamStatus: id === 3 ? 'OFFLINE' : 'ONLINE',
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function mountView() {
  const pinia = createPinia()
  const router = createRouter({ history: createMemoryHistory(), routes: [] })
  return mount(VideoMonitorView, {
    global: {
      plugins: [pinia, router, ElementPlus],
      directives: { permission: () => undefined },
      stubs: { HlsPlayer: PlayerStub },
    },
  })
}

async function setLayout(wrapper: ReturnType<typeof mountView>, mode: 1 | 4) {
  wrapper.findComponent({ name: 'ElSegmented' }).vm.$emit('update:modelValue', mode)
  await flushPromises()
}

describe('视频监控页面', () => {
  const cameras = [camera(1), camera(2), camera(3)]

  beforeEach(() => {
    vi.clearAllMocks()
    cameraApiMock.list.mockResolvedValue({
      records: cameras,
      total: cameras.length,
      page: 1,
      size: 200,
    })
    cameraApiMock.playback.mockImplementation((id: number) => Promise.resolve(playback(id)))
  })

  it('向活动画面分配摄像头、聚焦重复项并保留当前画面', async () => {
    const wrapper = mountView()
    await flushPromises()
    await setLayout(wrapper, 4)

    await wrapper.get('[data-slot-id="1"]').trigger('click')
    await wrapper.findAll('.camera-item')[1]?.trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-slot-id="1"]').text()).toContain('测试摄像头 2')
    expect(cameraApiMock.playback).toHaveBeenCalledTimes(2)

    await wrapper.get('[data-slot-id="2"]').trigger('click')
    await wrapper.findAll('.camera-item')[1]?.trigger('click')
    await flushPromises()

    expect(wrapper.get('[data-slot-id="1"]').attributes('aria-pressed')).toBe('true')
    expect(cameraApiMock.playback).toHaveBeenCalledTimes(2)

    await setLayout(wrapper, 1)
    expect(wrapper.findAll('.camera-tile')).toHaveLength(1)
    expect(wrapper.get('[data-slot-id="0"]').text()).toContain('测试摄像头 2')

    wrapper.unmount()
  })

  it('每个画面独立忽略过期的播放地址响应', async () => {
    const cameraTwo = deferred<PlaybackInfo>()
    const cameraThree = deferred<PlaybackInfo>()
    cameraApiMock.playback.mockImplementation((id: number) => {
      if (id === 2) return cameraTwo.promise
      if (id === 3) return cameraThree.promise
      return Promise.resolve(playback(id))
    })

    const wrapper = mountView()
    await flushPromises()
    await setLayout(wrapper, 4)
    await wrapper.get('[data-slot-id="1"]').trigger('click')

    await wrapper.findAll('.camera-item')[1]?.trigger('click')
    await wrapper.findAll('.camera-item')[2]?.trigger('click')
    cameraThree.resolve(playback(3))
    await flushPromises()
    cameraTwo.resolve(playback(2))
    await flushPromises()

    const slots = wrapper.findComponent(CameraGrid).props('slots') as CameraGridSlot[]
    expect(slots[1]?.camera?.id).toBe(3)
    expect(slots[1]?.playback?.cameraId).toBe(3)
    expect(slots[1]?.loading).toBe(false)
    expect(wrapper.find('[data-src="/hls/stream-3/index.m3u8"]').exists()).toBe(true)
    expect(wrapper.find('[data-src="/hls/stream-2/index.m3u8"]').exists()).toBe(false)

    wrapper.unmount()
  })
})
