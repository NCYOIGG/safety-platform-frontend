import { defineComponent } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CameraStream } from '@/api/safety/camera'
import CameraStreamManagementView from '@/views/video/cameras/index.vue'

const cameraApiMock = vi.hoisted(() => ({
  list: vi.fn(),
  detail: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  check: vi.fn(),
  mediaConfig: vi.fn(),
}))
const siteApiMock = vi.hoisted(() => ({ options: vi.fn() }))
const deviceApiMock = vi.hoisted(() => ({ list: vi.fn() }))
const deviceTypeApiMock = vi.hoisted(() => ({ options: vi.fn() }))

vi.mock('@/api/safety/camera', () => ({ cameraApi: cameraApiMock }))
vi.mock('@/api/resource/site', () => ({ siteApi: siteApiMock }))
vi.mock('@/api/resource/device', () => ({ deviceApi: deviceApiMock }))
vi.mock('@/api/resource/deviceType', () => ({ deviceTypeApi: deviceTypeApiMock }))

function camera(sourceMode: CameraStream['sourceMode'] = 'MANAGED_RTMP'): CameraStream {
  return {
    id: 7,
    deviceId: 21,
    deviceCode: 'CAM-007',
    deviceName: '东门出入口摄像头',
    siteId: 1,
    siteName: '滨江智慧工地一期',
    streamKey: 'gate-main',
    sourceMode,
    playbackUrl: '/hls/gate-main/index.m3u8',
    enabledStatus: 'ENABLED',
    streamStatus: 'ONLINE',
    lastCheckedAt: '2026-07-21T10:00:00',
    version: 4,
    createdAt: '2026-07-21T09:00:00',
    updatedAt: '2026-07-21T10:00:00',
  }
}

function mountView() {
  const DialogStub = defineComponent({
    props: { modelValue: Boolean, title: String },
    template:
      '<section v-if="modelValue" class="dialog-stub"><h2>{{ title }}</h2><slot /><footer><slot name="footer" /></footer></section>',
  })
  return mount(CameraStreamManagementView, {
    global: {
      plugins: [ElementPlus],
      directives: { permission: () => undefined },
      stubs: { ElDialog: DialogStub },
    },
  })
}

function button(wrapper: VueWrapper, label: string) {
  const target = wrapper.findAll('button').find((item) => item.text().trim() === label)
  if (!target) throw new Error(`未找到按钮：${label}`)
  return target
}

function componentByTestId(wrapper: VueWrapper, testId: string) {
  const component = wrapper.findComponent(`[data-testid="${testId}"]`)
  if (!component.exists()) throw new Error(`未找到组件：${testId}`)
  return component as VueWrapper
}

async function openCreate(wrapper: VueWrapper) {
  await button(wrapper, '新增摄像头').trigger('click')
  await flushPromises()
}

async function setDeviceAndStream(wrapper: VueWrapper, streamKey: string) {
  componentByTestId(wrapper, 'camera-device-select').vm.$emit('update:modelValue', 21)
  await wrapper.get('[data-testid="camera-stream-key"]').setValue(streamKey)
  await flushPromises()
}

describe('摄像头配置页面', () => {
  const writeText = vi.fn<(value: string) => Promise<void>>()

  beforeEach(() => {
    vi.clearAllMocks()
    writeText.mockResolvedValue()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    cameraApiMock.list.mockResolvedValue({
      records: [camera('MANAGED_RTMP'), { ...camera('CUSTOM'), id: 8, streamKey: 'yard' }],
      total: 2,
      page: 1,
      size: 10,
    })
    cameraApiMock.detail.mockResolvedValue(camera())
    cameraApiMock.create.mockResolvedValue(camera())
    cameraApiMock.update.mockResolvedValue(camera())
    cameraApiMock.mediaConfig.mockResolvedValue({
      publishServerUrl: 'rtmp://media.example.com:1935/live',
    })
    siteApiMock.options.mockResolvedValue([
      { id: 1, code: 'SITE-001', name: '滨江智慧工地一期' },
    ])
    deviceTypeApiMock.options.mockResolvedValue([
      { id: 3, code: 'CAMERA', name: '视频摄像头' },
    ])
    deviceApiMock.list.mockResolvedValue({
      records: [
        {
          id: 21,
          deviceCode: 'CAM-007',
          deviceName: '东门出入口摄像头',
          siteId: 1,
          siteName: '滨江智慧工地一期',
          deviceTypeId: 3,
          deviceTypeName: '视频摄像头',
          enabledStatus: 'ENABLED',
          onlineStatus: 'ONLINE',
          createdAt: '2026-07-21T09:00:00',
        },
      ],
      total: 1,
      page: 1,
      size: 200,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('使用当前 Element Plus 分段控件展示两种接入方式，并默认 OBS 推流', async () => {
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('OBS 推流')
    expect(wrapper.text()).toContain('自定义源')

    await openCreate(wrapper)
    const segmented = componentByTestId(wrapper, 'camera-source-mode')
    expect(segmented.exists()).toBe(true)
    expect((segmented.props() as { modelValue?: unknown }).modelValue).toBe('MANAGED_RTMP')
    expect(segmented.text()).toContain('OBS 推流')
    expect(segmented.text()).toContain('自定义视频源')
  })

  it('托管模式复制 OBS 参数，并显式提交 sourceMode 且不提交 sourceUrl', async () => {
    const wrapper = mountView()
    await flushPromises()
    await openCreate(wrapper)
    await setDeviceAndStream(wrapper, 'gate-new')

    await wrapper.get('[aria-label="复制 OBS 服务器"]').trigger('click')
    await wrapper.get('[aria-label="复制串流密钥"]').trigger('click')
    await button(wrapper, '保存').trigger('click')
    await flushPromises()

    expect(writeText).toHaveBeenNthCalledWith(1, 'rtmp://media.example.com:1935/live')
    expect(writeText).toHaveBeenNthCalledWith(2, 'gate-new')
    expect(cameraApiMock.create).toHaveBeenCalledWith({
      deviceId: 21,
      streamKey: 'gate-new',
      sourceMode: 'MANAGED_RTMP',
      enabledStatus: 'ENABLED',
    })
  })

  it('自定义模式显示并提交视频源地址', async () => {
    const wrapper = mountView()
    await flushPromises()
    await openCreate(wrapper)

    componentByTestId(wrapper, 'camera-source-mode').vm.$emit('update:modelValue', 'CUSTOM')
    await flushPromises()
    await setDeviceAndStream(wrapper, 'custom-yard')
    await wrapper
      .get('[data-testid="camera-source-url"]')
      .setValue('rtsp://camera.local/live')
    await button(wrapper, '保存').trigger('click')
    await flushPromises()

    expect(wrapper.text()).not.toContain('OBS 服务器')
    expect(cameraApiMock.create).toHaveBeenCalledWith({
      deviceId: 21,
      streamKey: 'custom-yard',
      sourceMode: 'CUSTOM',
      sourceUrl: 'rtsp://camera.local/live',
      enabledStatus: 'ENABLED',
    })
  })

  it('编辑自定义源时留空地址，保留后端已有地址', async () => {
    cameraApiMock.list.mockResolvedValue({ records: [camera('CUSTOM')], total: 1, page: 1, size: 10 })
    cameraApiMock.detail.mockResolvedValue(camera('CUSTOM'))
    const wrapper = mountView()
    await flushPromises()

    await button(wrapper, '编辑').trigger('click')
    await flushPromises()
    await button(wrapper, '保存').trigger('click')
    await flushPromises()

    expect(cameraApiMock.update).toHaveBeenCalledWith(7, {
      deviceId: 21,
      streamKey: 'gate-main',
      sourceMode: 'CUSTOM',
      enabledStatus: 'ENABLED',
      version: 4,
    })
  })

  it('托管流修改流标识前确认 OBS 同步和直播中断影响', async () => {
    const confirm = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm')
    const wrapper = mountView()
    await flushPromises()

    await button(wrapper, '编辑').trigger('click')
    await flushPromises()
    await wrapper.get('[data-testid="camera-stream-key"]').setValue('gate-renamed')
    await button(wrapper, '保存').trigger('click')
    await flushPromises()

    expect(confirm).toHaveBeenCalledWith(
      '修改托管流标识后，需要同步更新 OBS 串流密钥；当前直播和 AI 抽帧会短暂中断。确定保存吗？',
      '修改串流密钥',
      expect.objectContaining({ confirmButtonText: '确认修改', type: 'warning' }),
    )
    expect(cameraApiMock.update).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ streamKey: 'gate-renamed', sourceMode: 'MANAGED_RTMP' }),
    )
  })

  it('媒体配置加载失败时保留列表并禁用服务器复制', async () => {
    cameraApiMock.mediaConfig.mockRejectedValue(new Error('media unavailable'))
    const wrapper = mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('东门出入口摄像头')
    await openCreate(wrapper)
    expect(wrapper.text()).toContain('OBS 服务器地址加载失败')
    expect(wrapper.get('[aria-label="复制 OBS 服务器"]').attributes('disabled')).toBeDefined()
  })

  it('拒绝内部媒体 hostname，错误提示不泄露容器地址', async () => {
    cameraApiMock.mediaConfig.mockResolvedValue({
      publishServerUrl: 'rtmp://nginx-rtmp:1935/live',
    })
    const wrapper = mountView()
    await flushPromises()
    await openCreate(wrapper)

    expect(wrapper.text()).toContain('OBS 服务器地址加载失败')
    expect(wrapper.text()).not.toContain('nginx-rtmp')
    expect(wrapper.get('[aria-label="复制 OBS 服务器"]').attributes('disabled')).toBeDefined()
  })
})
