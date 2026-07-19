import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ProtectedEvidenceImage from '@/components/ProtectedEvidenceImage/ProtectedEvidenceImage.vue'

const evidenceApiMock = vi.hoisted(() => ({ image: vi.fn() }))
vi.mock('@/api/safety/evidence', () => ({ evidenceApi: evidenceApiMock }))

describe('鉴权证据图片', () => {
  const createObjectUrl = vi.fn<(blob: Blob) => string>()
  const revokeObjectUrl = vi.fn<(url: string) => void>()

  beforeEach(() => {
    vi.clearAllMocks()
    createObjectUrl.mockReturnValueOnce('blob:evidence-1').mockReturnValueOnce('blob:evidence-2')
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: createObjectUrl,
      revokeObjectURL: revokeObjectUrl,
    })
  })

  afterEach(() => vi.unstubAllGlobals())

  it('切换证据和卸载时释放 Blob 地址', async () => {
    evidenceApiMock.image.mockResolvedValue(new Blob(['image']))
    const wrapper = mount(ProtectedEvidenceImage, {
      props: { evidenceId: 1, variant: 'ORIGINAL', alt: '证据图片', width: 16, height: 9 },
      global: { plugins: [ElementPlus] },
    })
    await flushPromises()

    expect(wrapper.get('img').attributes('src')).toBe('blob:evidence-1')
    await wrapper.setProps({ evidenceId: 2 })
    await flushPromises()

    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:evidence-1')
    expect(wrapper.get('img').attributes('src')).toBe('blob:evidence-2')
    wrapper.unmount()
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:evidence-2')
  })
})
