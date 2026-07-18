import { defineComponent, h, onBeforeUnmount } from 'vue'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CameraGrid from '@/components/CameraGrid/CameraGrid.vue'
import type { CameraGridSlot } from '@/components/CameraGrid/types'
import type { CameraStream, PlaybackInfo } from '@/api/safety/camera'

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
    playbackUrl: `/hls/stream-${id}/index.m3u8`,
    enabledStatus: 'ENABLED',
    streamStatus: 'ONLINE',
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
    streamStatus: 'ONLINE',
  }
}

function populatedSlots(): CameraGridSlot[] {
  return Array.from({ length: 4 }, (_, id) => ({
    id,
    camera: camera(id + 1),
    playback: playback(id + 1),
    loading: false,
  }))
}

function mountGrid(mode: 1 | 4 = 4) {
  return mount(CameraGrid, {
    props: { mode, slots: populatedSlots(), activeSlot: 0 },
    global: {
      plugins: [ElementPlus],
      directives: { permission: () => undefined },
      stubs: { HlsPlayer: PlayerStub },
    },
  })
}

describe('CameraGrid', () => {
  beforeEach(() => destroyPlayer.mockClear())

  it('renders four explicit button-like slots and emits the active slot', async () => {
    const wrapper = mountGrid()

    expect(wrapper.findAll('.camera-tile')).toHaveLength(4)
    expect(wrapper.findAll('.player-stub')).toHaveLength(4)
    expect(wrapper.get('[data-slot-id="0"]').attributes('role')).toBe('button')
    expect(wrapper.get('[data-slot-id="0"]').attributes('aria-pressed')).toBe('true')

    await wrapper.get('[data-slot-id="2"]').trigger('click')
    expect(wrapper.emitted('update:activeSlot')).toEqual([[2]])

    wrapper.unmount()
  })

  it('unmounts the three hidden players when switching from four to one', async () => {
    const wrapper = mountGrid()

    await wrapper.setProps({ mode: 1 })

    expect(wrapper.findAll('.camera-tile')).toHaveLength(1)
    expect(wrapper.findAll('.player-stub')).toHaveLength(1)
    expect(destroyPlayer).toHaveBeenCalledTimes(3)
    expect(destroyPlayer.mock.calls.map(([source]) => source).sort()).toEqual([
      '/hls/stream-2/index.m3u8',
      '/hls/stream-3/index.m3u8',
      '/hls/stream-4/index.m3u8',
    ])

    wrapper.unmount()
  })

  it('emits reload only for the failed slot', async () => {
    const slots = populatedSlots()
    slots[1] = {
      id: 1,
      camera: camera(2),
      loading: false,
      error: '播放地址获取失败，请稍后重试',
    }
    const wrapper = mount(CameraGrid, {
      props: { mode: 4, slots, activeSlot: 1 },
      global: {
        plugins: [ElementPlus],
        directives: { permission: () => undefined },
        stubs: { HlsPlayer: PlayerStub },
      },
    })

    await wrapper.get('[data-slot-id="1"] .tile-placeholder .el-button').trigger('click')
    expect(wrapper.emitted('reload')).toEqual([[1]])

    wrapper.unmount()
  })
})
