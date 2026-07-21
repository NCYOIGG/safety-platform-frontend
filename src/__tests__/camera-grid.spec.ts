import { defineComponent, h, onBeforeUnmount } from 'vue'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CameraGrid from '@/components/CameraGrid/CameraGrid.vue'
import type { CameraGridSlot } from '@/components/CameraGrid/types'
import type { CameraStream, PlaybackInfo } from '@/api/safety/camera'
import type { AiTask, AiTaskRuntimeStatus } from '@/api/safety/aiTask'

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

function aiTask(cameraId: number, runtimeStatus: AiTaskRuntimeStatus, enabled = true): AiTask {
  return {
    id: cameraId,
    cameraId,
    deviceId: 100 + cameraId,
    deviceCode: `CAM-${cameraId}`,
    cameraName: `测试摄像头 ${cameraId}`,
    siteId: 1,
    siteName: '滨江智慧工地一期',
    enabled,
    frameIntervalSeconds: 5,
    timeoutMs: 3000,
    runtimeStatus,
    totalFrames: 12,
    consecutiveFailures: runtimeStatus === 'ERROR' ? 1 : 0,
    lastAttemptAt: '2026-07-21T09:00:00',
    lastSuccessAt: '2026-07-21T08:59:55',
    lastFailureAt: runtimeStatus === 'ERROR' ? '2026-07-21T09:00:00' : null,
    lastError: runtimeStatus === 'ERROR' ? 'AI 服务响应超时' : null,
    version: 1,
    updatedAt: '2026-07-21T09:00:00',
  }
}

function aiTasks(): AiTask[] {
  return [
    aiTask(1, 'IDLE'),
    aiTask(2, 'RUNNING'),
    aiTask(3, 'ERROR'),
    aiTask(4, 'STOPPED', false),
  ]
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
    props: {
      mode,
      slots: populatedSlots(),
      activeSlot: 0,
      aiTasks: aiTasks(),
      aiTaskLoadState: 'READY',
    },
    global: {
      plugins: [ElementPlus],
      directives: { permission: () => undefined },
      stubs: { HlsPlayer: PlayerStub },
    },
  })
}

describe('摄像头宫格', () => {
  beforeEach(() => destroyPlayer.mockClear())

  it('渲染四个可操作画面并提交当前活动画面', async () => {
    const wrapper = mountGrid()

    expect(wrapper.findAll('.camera-tile')).toHaveLength(4)
    expect(wrapper.findAll('.player-stub')).toHaveLength(4)
    expect(wrapper.get('[data-slot-id="0"]').attributes('role')).toBe('button')
    expect(wrapper.get('[data-slot-id="0"]').attributes('aria-pressed')).toBe('true')

    await wrapper.get('[data-slot-id="2"]').trigger('click')
    expect(wrapper.emitted('update:activeSlot')).toEqual([[2]])

    wrapper.unmount()
  })

  it('显示每个摄像头的真实 AI 任务状态', () => {
    const wrapper = mountGrid()
    const states = wrapper.findAll('.ai-state')

    expect(states.map((state) => state.text())).toEqual([
      'AI 已启用',
      'AI 识别中',
      'AI 运行异常',
      'AI 已停止',
    ])
    expect(wrapper.text()).not.toContain('AI 待接入')
    expect(states[2]?.attributes('title')).toBe('AI 服务响应超时')

    wrapper.unmount()
  })

  it('从四宫格切换为单画面时卸载三个隐藏播放器', async () => {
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

  it('仅为加载失败的画面提交重新加载事件', async () => {
    const slots = populatedSlots()
    slots[1] = {
      id: 1,
      camera: camera(2),
      loading: false,
      error: '播放地址获取失败，请稍后重试',
    }
    const wrapper = mount(CameraGrid, {
      props: {
        mode: 4,
        slots,
        activeSlot: 1,
        aiTasks: aiTasks(),
        aiTaskLoadState: 'READY',
      },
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
