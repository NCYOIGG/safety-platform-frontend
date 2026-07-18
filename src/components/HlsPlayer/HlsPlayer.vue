<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import Hls, { Events, type ErrorData } from 'hls.js'
import { RefreshCw, VideoOff } from 'lucide-vue-next'

type PlayerState = 'idle' | 'loading' | 'ready' | 'playing' | 'reconnecting' | 'error'
const LOAD_TIMEOUT_MS = 10_000
const RECONNECT_DELAYS_MS = [1_000, 2_000, 5_000, 10_000, 30_000] as const

const props = withDefaults(defineProps<{ src?: string; muted?: boolean }>(), {
  src: '',
  muted: true,
})
const emit = defineEmits<{ 'state-change': [state: PlayerState] }>()

const video = ref<HTMLVideoElement>()
const state = ref<PlayerState>('idle')
const errorMessage = ref('')
const reconnectAttempt = ref(0)
let hls: Hls | null = null
let attemptId = 0
let loadTimeout: ReturnType<typeof setTimeout> | undefined
let reconnectTimeout: ReturnType<typeof setTimeout> | undefined
const removeListeners: Array<() => void> = []

function clearLoadTimeout() {
  if (loadTimeout === undefined) return
  clearTimeout(loadTimeout)
  loadTimeout = undefined
}

function clearReconnectTimeout() {
  if (reconnectTimeout === undefined) return
  clearTimeout(reconnectTimeout)
  reconnectTimeout = undefined
}

function setState(nextState: PlayerState, message = '') {
  if (nextState !== 'loading') clearLoadTimeout()
  state.value = nextState
  errorMessage.value = message
  emit('state-change', nextState)
}

function listen<K extends keyof HTMLMediaElementEventMap>(
  element: HTMLVideoElement,
  event: K,
  handler: (event: HTMLMediaElementEventMap[K]) => void,
) {
  element.addEventListener(event, handler)
  removeListeners.push(() => element.removeEventListener(event, handler))
}

function teardown() {
  attemptId += 1
  clearLoadTimeout()
  clearReconnectTimeout()
  for (const remove of removeListeners.splice(0)) remove()
  hls?.destroy()
  hls = null

  const element = video.value
  if (element) {
    element.pause()
    element.removeAttribute('src')
    element.load()
  }
}

function playWhenAllowed(element: HTMLVideoElement, currentAttempt: number) {
  void element.play().catch(() => {
    if (currentAttempt === attemptId && state.value !== 'error') setState('ready')
  })
}

function scheduleReconnect(message: string) {
  teardown()
  const delay = RECONNECT_DELAYS_MS[reconnectAttempt.value]
  if (delay === undefined) {
    setState('error', `${message}，已达到自动重连上限`)
    return
  }

  reconnectAttempt.value += 1
  const scheduledAttempt = attemptId
  const delaySeconds = delay / 1_000
  setState(
    'reconnecting',
    `${message}，${delaySeconds} 秒后自动重连（${reconnectAttempt.value}/${RECONNECT_DELAYS_MS.length}）`,
  )
  reconnectTimeout = setTimeout(() => {
    reconnectTimeout = undefined
    if (scheduledAttempt !== attemptId) return
    void initialize()
  }, delay)
}

async function initialize() {
  teardown()
  const currentAttempt = attemptId
  const source = props.src.trim()
  if (!source) {
    setState('idle')
    return
  }

  await nextTick()
  if (currentAttempt !== attemptId) return
  const element = video.value
  if (!element) return

  setState('loading')
  loadTimeout = setTimeout(() => {
    if (currentAttempt !== attemptId || state.value !== 'loading') return
    scheduleReconnect('视频流加载超时，请检查推流状态')
  }, LOAD_TIMEOUT_MS)
  listen(element, 'playing', () => {
    if (currentAttempt !== attemptId) return
    reconnectAttempt.value = 0
    setState('playing')
  })

  if (element.canPlayType('application/vnd.apple.mpegurl')) {
    listen(element, 'loadedmetadata', () => {
      if (currentAttempt !== attemptId) return
      setState('ready')
      playWhenAllowed(element, currentAttempt)
    })
    listen(element, 'error', () => {
      if (currentAttempt !== attemptId) return
      scheduleReconnect('视频流加载失败，请检查推流状态')
    })
    element.src = source
    element.load()
    return
  }

  if (!Hls.isSupported()) {
    setState('error', '当前浏览器不支持 HLS 播放')
    return
  }

  const instance = new Hls({ enableWorker: true, lowLatencyMode: false })
  hls = instance
  instance.on(Events.MANIFEST_PARSED, () => {
    if (currentAttempt !== attemptId) return
    setState('ready')
    playWhenAllowed(element, currentAttempt)
  })
  instance.on(Events.ERROR, (_event: string, data: ErrorData) => {
    if (currentAttempt !== attemptId || !data.fatal) return
    scheduleReconnect('视频流暂不可用，请确认推流已启动')
  })
  instance.attachMedia(element)
  instance.loadSource(source)
}

function retry() {
  reconnectAttempt.value = 0
  void initialize()
}

watch(
  () => props.src,
  () => {
    reconnectAttempt.value = 0
    void initialize()
  },
  { immediate: true },
)
onBeforeUnmount(teardown)
defineExpose({ retry })
</script>

<template>
  <div class="hls-player" :data-state="state">
    <video ref="video" controls playsinline :muted="muted" />

    <div v-if="state === 'idle'" class="player-overlay">
      <VideoOff :size="34" aria-hidden="true" />
      <p>暂无视频源</p>
    </div>

    <div v-else-if="state === 'loading'" class="player-overlay" aria-live="polite">
      <span class="player-spinner" aria-hidden="true" />
      <p>正在连接视频流</p>
    </div>

    <div
      v-else-if="state === 'reconnecting' || state === 'error'"
      class="player-overlay"
      role="alert"
    >
      <VideoOff :size="34" aria-hidden="true" />
      <p>{{ errorMessage }}</p>
      <el-button
        v-permission="'safety:monitor:view'"
        class="retry-button"
        type="primary"
        :icon="RefreshCw"
        @click="retry"
      >
        {{ state === 'reconnecting' ? '立即重试' : '重新加载' }}
      </el-button>
    </div>
  </div>
</template>

<style scoped>
.hls-player {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  background: #071426;
}

video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  background: #071426;
}

.player-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 24px;
  color: #cbd5e1;
  text-align: center;
  background: rgba(7, 20, 38, 0.86);
}

.player-overlay p {
  max-width: 420px;
  margin: 0;
  line-height: 1.6;
}

.player-spinner {
  width: 30px;
  height: 30px;
  border: 3px solid rgba(203, 213, 225, 0.28);
  border-top-color: #13c2c2;
  border-radius: 50%;
  animation: player-spin 0.8s linear infinite;
}

@keyframes player-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .player-spinner {
    animation-duration: 1.8s;
  }
}
</style>
