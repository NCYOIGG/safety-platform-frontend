import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

function lastInstance() {
  return hlsMock.instances[hlsMock.instances.length - 1]
}

function emitFatal(instance = lastInstance()) {
  instance?.handlers.get('error')?.('error', { fatal: true })
}

describe('HlsPlayer', () => {
  beforeEach(() => {
    hlsMock.instances.length = 0
    hlsMock.isSupported.mockReturnValue(true)
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('')
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined)
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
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

  it('reconnects at 1/2/5/10/30 seconds and stops after five retries', async () => {
    vi.useFakeTimers()
    const wrapper = mountPlayer()
    await flushPromises()
    const delays = [1_000, 2_000, 5_000, 10_000, 30_000]

    for (const [index, delay] of delays.entries()) {
      const current = lastInstance()
      emitFatal(current)
      await flushPromises()

      expect(wrapper.attributes('data-state')).toBe('reconnecting')
      expect(wrapper.text()).toContain(`${delay / 1_000} 秒后自动重连（${index + 1}/5）`)
      expect(current?.destroy).toHaveBeenCalledOnce()

      await vi.advanceTimersByTimeAsync(delay - 1)
      expect(hlsMock.instances).toHaveLength(index + 1)
      await vi.advanceTimersByTimeAsync(1)
      await flushPromises()
      expect(hlsMock.instances).toHaveLength(index + 2)
    }

    emitFatal()
    await flushPromises()
    expect(wrapper.attributes('data-state')).toBe('error')
    expect(wrapper.text()).toContain('已达到自动重连上限')

    await vi.advanceTimersByTimeAsync(60_000)
    expect(hlsMock.instances).toHaveLength(6)

    wrapper.unmount()
  })

  it('resets the reconnect sequence after playback succeeds', async () => {
    vi.useFakeTimers()
    const wrapper = mountPlayer()
    await flushPromises()

    emitFatal()
    await vi.advanceTimersByTimeAsync(1_000)
    await flushPromises()
    emitFatal()
    await vi.advanceTimersByTimeAsync(2_000)
    await flushPromises()

    await wrapper.get('video').trigger('playing')
    expect(wrapper.attributes('data-state')).toBe('playing')

    emitFatal()
    await flushPromises()
    expect(wrapper.text()).toContain('1 秒后自动重连（1/5）')

    wrapper.unmount()
  })

  it('manual retry cancels the timer and resets the reconnect sequence', async () => {
    vi.useFakeTimers()
    const wrapper = mountPlayer()
    await flushPromises()

    emitFatal()
    await vi.advanceTimersByTimeAsync(1_000)
    await flushPromises()
    emitFatal()
    await flushPromises()
    expect(wrapper.text()).toContain('2 秒后自动重连（2/5）')

    await wrapper.get('.retry-button').trigger('click')
    await flushPromises()
    expect(hlsMock.instances).toHaveLength(3)

    emitFatal()
    await flushPromises()
    expect(wrapper.text()).toContain('1 秒后自动重连（1/5）')

    await vi.advanceTimersByTimeAsync(1_000)
    await flushPromises()
    expect(hlsMock.instances).toHaveLength(4)

    wrapper.unmount()
  })

  it('cancels a pending reconnect when the source changes', async () => {
    vi.useFakeTimers()
    const wrapper = mountPlayer()
    await flushPromises()
    const firstInstance = hlsMock.instances[0]

    emitFatal(firstInstance)
    await flushPromises()
    await wrapper.setProps({ src: '/hls/yard/index.m3u8' })
    await flushPromises()

    expect(firstInstance?.destroy).toHaveBeenCalledOnce()
    expect(hlsMock.instances).toHaveLength(2)
    expect(hlsMock.instances[1]?.loadSource).toHaveBeenCalledWith('/hls/yard/index.m3u8')

    await vi.advanceTimersByTimeAsync(1_000)
    await flushPromises()
    expect(hlsMock.instances).toHaveLength(2)

    wrapper.unmount()
  })

  it('cancels a pending reconnect when unmounted', async () => {
    vi.useFakeTimers()
    const wrapper = mountPlayer()
    await flushPromises()

    emitFatal()
    await flushPromises()
    wrapper.unmount()

    await vi.advanceTimersByTimeAsync(1_000)
    await flushPromises()
    expect(hlsMock.instances).toHaveLength(1)
  })

  it('turns a load timeout into the first bounded reconnect', async () => {
    vi.useFakeTimers()
    const wrapper = mountPlayer()
    await flushPromises()

    await vi.advanceTimersByTimeAsync(10_000)
    await flushPromises()

    expect(wrapper.attributes('data-state')).toBe('reconnecting')
    expect(wrapper.text()).toContain('视频流加载超时')
    expect(wrapper.text()).toContain('1 秒后自动重连（1/5）')

    wrapper.unmount()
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
