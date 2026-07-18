import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import HlsPlayer from '@/components/HlsPlayer/HlsPlayer.vue'

const hlsMock = vi.hoisted(() => ({
  instances: [] as Array<{
    handlers: Map<string, (...args: unknown[]) => void>
    attachMedia: ReturnType<typeof vi.fn>
    loadSource: ReturnType<typeof vi.fn>
    destroy: ReturnType<typeof vi.fn>
  }>,
  isSupported: vi.fn<() => boolean>(() => true),
}))

vi.mock('hls.js', () => {
  class MockHls {
    static isSupported = hlsMock.isSupported
    handlers = new Map<string, (...args: unknown[]) => void>()
    attachMedia = vi.fn<(media: HTMLMediaElement) => void>()
    loadSource = vi.fn<(source: string) => void>()
    destroy = vi.fn<() => void>()

    constructor() {
      hlsMock.instances.push(this)
    }

    on(event: string, handler: (...args: unknown[]) => void) {
      this.handlers.set(event, handler)
    }
  }

  return {
    default: MockHls,
    Events: { MANIFEST_PARSED: 'manifestParsed', ERROR: 'error' },
  }
})

const mountPlayer = (src = '/hls/test1/index.m3u8') =>
  mount(HlsPlayer, {
    props: { src },
    global: {
      plugins: [ElementPlus],
      directives: { permission: () => undefined },
    },
  })

describe('HlsPlayer', () => {
  beforeEach(() => {
    hlsMock.instances.length = 0
    hlsMock.isSupported.mockReturnValue(true)
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('')
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined)
  })

  it('uses hls.js and releases the instance when unmounted', async () => {
    const wrapper = mountPlayer()
    await flushPromises()

    const instance = hlsMock.instances[0]
    expect(instance).toBeDefined()
    expect(instance?.attachMedia).toHaveBeenCalledOnce()
    expect(instance?.loadSource).toHaveBeenCalledWith('/hls/test1/index.m3u8')

    instance?.handlers.get('manifestParsed')?.('manifestParsed', {})
    await flushPromises()
    expect(wrapper.attributes('data-state')).toBe('ready')

    wrapper.unmount()
    expect(instance?.destroy).toHaveBeenCalledOnce()
  })

  it('waits for a manual retry after a fatal stream error', async () => {
    const wrapper = mountPlayer()
    await flushPromises()
    const firstInstance = hlsMock.instances[0]

    firstInstance?.handlers.get('error')?.('error', { fatal: true })
    await flushPromises()
    expect(wrapper.attributes('data-state')).toBe('error')
    expect(wrapper.text()).toContain('视频流暂不可用')

    await wrapper.get('.retry-button').trigger('click')
    await flushPromises()
    expect(firstInstance?.destroy).toHaveBeenCalledOnce()
    expect(hlsMock.instances).toHaveLength(2)

    wrapper.unmount()
  })

  it('shows a timeout error and waits for a manual retry', async () => {
    vi.useFakeTimers()
    const wrapper = mountPlayer()
    await flushPromises()
    const firstInstance = hlsMock.instances[0]

    await vi.advanceTimersByTimeAsync(10_000)
    await flushPromises()

    expect(wrapper.attributes('data-state')).toBe('error')
    expect(wrapper.text()).toContain('视频流加载超时')
    expect(firstInstance?.destroy).toHaveBeenCalledOnce()

    await wrapper.get('.retry-button').trigger('click')
    await flushPromises()
    expect(hlsMock.instances).toHaveLength(2)

    wrapper.unmount()
    vi.useRealTimers()
  })

  it('prefers native HLS support when the browser provides it', async () => {
    vi.mocked(HTMLMediaElement.prototype.canPlayType).mockReturnValue('probably')
    const wrapper = mountPlayer()
    await flushPromises()

    const element = wrapper.get('video').element as HTMLVideoElement
    expect(element.getAttribute('src')).toBe('/hls/test1/index.m3u8')
    expect(hlsMock.instances).toHaveLength(0)

    wrapper.unmount()
    expect(element.getAttribute('src')).toBeNull()
  })
})
