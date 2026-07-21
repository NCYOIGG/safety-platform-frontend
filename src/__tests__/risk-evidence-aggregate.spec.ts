import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import RiskEvidenceView from '@/views/risk/evidence/index.vue'
import type { EvidenceImage, EvidenceSnapshot, RiskEvidence } from '@/api/safety/evidence'

const evidenceApiMock = vi.hoisted(() => ({
  list: vi.fn(),
  detail: vi.fn(),
  review: vi.fn(),
}))
const cameraApiMock = vi.hoisted(() => ({ list: vi.fn() }))
const siteApiMock = vi.hoisted(() => ({ options: vi.fn() }))

vi.mock('@/api/safety/evidence', () => ({ evidenceApi: evidenceApiMock }))
vi.mock('@/api/safety/camera', () => ({ cameraApi: cameraApiMock }))
vi.mock('@/api/resource/site', () => ({ siteApi: siteApiMock }))

function image(variant: 'ORIGINAL' | 'ANNOTATED', suffix: string): EvidenceImage {
  return {
    variant,
    url: `/images/${suffix}.jpg`,
    sha256: `sha-${suffix}`,
    contentType: 'image/jpeg',
    sizeBytes: 2048,
    width: 1280,
    height: 720,
  }
}

function snapshot(snapshotType: 'FIRST' | 'BEST' | 'LATEST', seconds: string): EvidenceSnapshot {
  return {
    snapshotType,
    detectedAt: `2026-07-21T10:00:${seconds}`,
    confidence: snapshotType === 'BEST' ? 0.96 : 0.85,
    originalImage: image('ORIGINAL', `${snapshotType.toLowerCase()}-original`),
    annotatedImage: image('ANNOTATED', `${snapshotType.toLowerCase()}-annotated`),
    boundingBoxes: [{ order: 0, confidence: 0.9, x: 0.1, y: 0.2, width: 0.3, height: 0.4 }],
  }
}

function evidence(): RiskEvidence {
  const snapshots = [snapshot('FIRST', '00'), snapshot('BEST', '20'), snapshot('LATEST', '42')]
  return {
    id: 21,
    inferenceRecordId: 31,
    inferenceId: 'inf-31',
    cameraId: 1,
    deviceId: 101,
    deviceCode: 'CAM-1',
    deviceName: '东门摄像头',
    siteId: 1,
    siteName: '滨江智慧工地一期',
    riskType: 'OPEN_FLAME',
    confidence: 0.96,
    targetCount: 1,
    modelVersion: 'ppe-v1+cigarette-v1+fire-v1',
    status: 'PENDING_REVIEW',
    detectedAt: '2026-07-21T10:00:42',
    occurrenceCount: 12,
    firstDetectedAt: '2026-07-21T10:00:00',
    lastDetectedAt: '2026-07-21T10:00:42',
    activityStatus: 'ACTIVE',
    subjectKind: 'FIRE_SOURCE',
    snapshots,
    originalImage: snapshots[1]!.originalImage,
    annotatedImage: snapshots[1]!.annotatedImage,
    boundingBoxes: snapshots[1]!.boundingBoxes,
    version: 2,
    createdAt: '2026-07-21T10:00:00',
    updatedAt: '2026-07-21T10:00:42',
  }
}

async function mountView() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/risk/evidence', component: RiskEvidenceView }],
  })
  await router.push('/risk/evidence')
  await router.isReady()
  const ProtectedImageStub = defineComponent({
    name: 'ProtectedEvidenceImage',
    props: ['evidenceId', 'variant', 'snapshot'],
    template: '<div class="protected-image-stub" :data-snapshot="snapshot"><slot /></div>',
  })
  const DrawerStub = defineComponent({
    props: { modelValue: Boolean, title: String },
    template: '<section v-if="modelValue"><h2>{{ title }}</h2><slot /></section>',
  })
  return mount(RiskEvidenceView, {
    global: {
      plugins: [router, ElementPlus],
      directives: { permission: () => undefined },
      stubs: { ProtectedEvidenceImage: ProtectedImageStub, ElDrawer: DrawerStub },
    },
  })
}

describe('风险聚合事件页面', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    const item = evidence()
    evidenceApiMock.list.mockResolvedValue({ records: [item], total: 1, page: 1, size: 20 })
    evidenceApiMock.detail.mockResolvedValue(item)
    siteApiMock.options.mockResolvedValue([])
    cameraApiMock.list.mockResolvedValue({ records: [], total: 0, page: 1, size: 200 })
  })

  it('在列表和详情中显示聚合统计并切换三类快照', async () => {
    const wrapper = await mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('共 1 个聚合事件')
    expect(wrapper.text()).toContain('2026-07-21 10:00:00')
    expect(wrapper.text()).toContain('至 2026-07-21 10:00:42 · 42 秒')
    expect(wrapper.text()).toContain('12')
    expect(wrapper.text()).toContain('进行中')

    const detailButton = wrapper.findAll('button').find((button) => button.text().trim() === '详情')
    await detailButton?.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('风险事件详情')
    expect(wrapper.text()).toContain('首帧')
    expect(wrapper.text()).toContain('最佳帧')
    expect(wrapper.text()).toContain('末帧')
    expect(wrapper.text()).toContain('火源')
    expect(wrapper.text()).toContain('最高置信度')
    expect(wrapper.get('.protected-image-stub').attributes('data-snapshot')).toBe('BEST')

    const snapshotControl = wrapper.findAllComponents({ name: 'ElSegmented' })[0]
    snapshotControl?.vm.$emit('update:modelValue', 'FIRST')
    await flushPromises()
    expect(wrapper.get('.protected-image-stub').attributes('data-snapshot')).toBe('FIRST')
  })

  it('兼容缺少聚合字段和快照列表的旧证据响应', async () => {
    const legacyEvidence = evidence()
    delete legacyEvidence.occurrenceCount
    delete legacyEvidence.firstDetectedAt
    delete legacyEvidence.lastDetectedAt
    delete legacyEvidence.activityStatus
    delete legacyEvidence.subjectKind
    delete legacyEvidence.snapshots
    evidenceApiMock.list.mockResolvedValue({
      records: [legacyEvidence],
      total: 1,
      page: 1,
      size: 20,
    })
    evidenceApiMock.detail.mockResolvedValue(legacyEvidence)

    const wrapper = await mountView()
    await flushPromises()

    expect(wrapper.text()).toContain('已结束')
    const detailButton = wrapper.findAll('button').find((button) => button.text().trim() === '详情')
    await detailButton?.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('火源')
    expect(wrapper.text()).toContain('命中次数1')
    expect(wrapper.get('.protected-image-stub').attributes('data-snapshot')).toBeUndefined()
  })
})
