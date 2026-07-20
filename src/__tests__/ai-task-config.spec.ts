import { defineComponent, type App } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AiTaskConfigView from '@/views/ai/config/index.vue'
import type { AiTask } from '@/api/safety/aiTask'
import { installPermissionDirective } from '@/directives/permission'
import { useAuthStore } from '@/stores/auth'

const aiTaskApiMock = vi.hoisted(() => ({
  list: vi.fn(),
  detail: vi.fn(),
  update: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
}))

vi.mock('@/api/safety/aiTask', () => ({ aiTaskApi: aiTaskApiMock }))

function task(overrides: Partial<AiTask> = {}): AiTask {
  return {
    id: 17,
    cameraId: 7,
    deviceId: 27,
    deviceCode: 'CAM-007',
    cameraName: '东门出入口摄像头',
    siteId: 1,
    siteName: '滨江智慧工地一期',
    enabled: false,
    frameIntervalSeconds: 5,
    timeoutMs: 3000,
    runtimeStatus: 'STOPPED',
    totalFrames: 126,
    consecutiveFailures: 0,
    lastAttemptAt: '2026-07-21T10:10:00',
    lastSuccessAt: '2026-07-21T10:09:58',
    lastFailureAt: null,
    lastError: null,
    version: 4,
    updatedAt: '2026-07-21T10:10:00',
    ...overrides,
  }
}

function mountView(permissions: string[] = []) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const auth = useAuthStore(pinia)
  auth.$patch({
    user: {
      id: 1,
      username: 'tester',
      realName: '测试人员',
      email: 'tester@example.com',
      roles: ['DEVICE_ADMIN'],
      permissions,
      createdAt: '2026-07-21T09:00:00',
    },
  })
  const permissionPlugin = { install: (app: App) => installPermissionDirective(app) }
  const DialogStub = defineComponent({
    props: { modelValue: Boolean, title: String },
    template:
      '<section v-if="modelValue"><h2>{{ title }}</h2><slot /><footer><slot name="footer" /></footer></section>',
  })
  return mount(AiTaskConfigView, {
    global: {
      plugins: [pinia, ElementPlus, permissionPlugin],
      stubs: { ElDialog: DialogStub },
    },
  })
}

describe('AI 任务配置页面', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    aiTaskApiMock.list.mockResolvedValue([
      task(),
      task({
        id: 18,
        cameraId: 8,
        deviceCode: 'CAM-008',
        cameraName: '材料堆场摄像头',
        enabled: true,
        runtimeStatus: 'ERROR',
        consecutiveFailures: 2,
        lastError: 'AI 服务响应超时',
      }),
    ])
    aiTaskApiMock.detail.mockResolvedValue(task())
    aiTaskApiMock.update.mockResolvedValue(task())
    aiTaskApiMock.start.mockResolvedValue(task({ enabled: true, runtimeStatus: 'IDLE' }))
    aiTaskApiMock.stop.mockResolvedValue(task())
  })

  it('显示任务参数、运行状态、累计数据和中文异常信息', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(aiTaskApiMock.list).toHaveBeenCalledOnce()
    expect(wrapper.text()).toContain('东门出入口摄像头')
    expect(wrapper.text()).toContain('滨江智慧工地一期')
    expect(wrapper.text()).toContain('5 秒')
    expect(wrapper.text()).toContain('3000 毫秒')
    expect(wrapper.text()).toContain('已停止')
    expect(wrapper.text()).toContain('运行异常')
    expect(wrapper.text()).toContain('AI 服务响应超时')
    expect(wrapper.text()).toContain('126')
  })

  it('没有更新权限时隐藏编辑、启动和停止命令', async () => {
    const wrapper = mountView(['safety:ai-config:view'])
    await flushPromises()

    const commands = wrapper.findAll('button').map((button) => button.text().trim())
    expect(commands).not.toContain('编辑')
    expect(commands).not.toContain('启动')
    expect(commands).not.toContain('停止')
  })

  it('有权限时确认启动，并用详情版本保存配置', async () => {
    const confirm = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm')
    const wrapper = mountView(['safety:ai-config:view', 'safety:ai-config:update'])
    await flushPromises()

    const startButton = wrapper.findAll('button').find((button) => button.text().trim() === '启动')
    expect(startButton).toBeDefined()
    await startButton?.trigger('click')
    await flushPromises()

    expect(confirm).toHaveBeenCalledWith(
      '确定启动“东门出入口摄像头”的 AI 抽帧任务吗？',
      '启动任务确认',
      expect.objectContaining({ confirmButtonText: '确认启动' }),
    )
    expect(aiTaskApiMock.start).toHaveBeenCalledWith(7)

    const editButton = wrapper.findAll('button').find((button) => button.text().trim() === '编辑')
    await editButton?.trigger('click')
    await flushPromises()
    const saveButton = wrapper
      .findAll('button')
      .find((button) => button.text().trim() === '保存配置')
    await saveButton?.trigger('click')
    await flushPromises()

    expect(aiTaskApiMock.detail).toHaveBeenCalledWith(7)
    expect(aiTaskApiMock.update).toHaveBeenCalledWith(7, {
      frameIntervalSeconds: 5,
      timeoutMs: 3000,
      version: 4,
    })
  })
})
