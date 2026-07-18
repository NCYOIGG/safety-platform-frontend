<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import Hls, { Events, type ErrorData } from 'hls.js'
import { RefreshCw, VideoOff } from 'lucide-vue-next'

type PlayerState = 'idle' | 'loading' | 'ready' | 'playing' | 'error'
const LOAD_TIMEOUT_MS = 10_000

const props = withDefaults(defineProps<{ src?: string; muted?: boolean }>(), {
  src: '',
  muted: true,
})
const emit = defineEmits<{ 'state-change': [state: PlayerState] }>()

const video = ref<HTMLVideoElement>()
const state = ref<PlayerState>('idle')
const errorMessage = ref('')
let hls: Hls | null = null
let attemptId = 0
let loadTimeout: ReturnType<typeof setTimeout> | undefined
const removeListeners: Array<() => void> = []

function clearLoadTimeout() {
  if (loadTimeout === undefined) return
  clearTimeout(loadTimeout)
  loadTimeout = undefined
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

function playWhenAllowed(element: HTMLVideoElement) {
  void element.play().catch(() => {
    if (state.value !== 'error') setState('ready')
  })
}

async function initialize() {
  teardown()
  const source = props.src.trim()
  if (!source) {
    setState('idle')
    return
  }

  await nextTick()
  const element = video.value
  if (!element) return

  const currentAttempt = attemptId
  setState('loading')
  loadTimeout = setTimeout(() => {
    if (currentAttempt !== attemptId || state.value !== 'loading') return
    teardown()
    setState('error', '视频流加载超时，请检查推流状态后重试')
  }, LOAD_TIMEOUT_MS)
  listen(element, 'playing', () => setState('playing'))

  if (element.canPlayType('application/vnd.apple.mpegurl')) {
    listen(element, 'loadedmetadata', () => {
      if (currentAttempt !== attemptId) return
      setState('ready')
      playWhenAllowed(element)
    })
    listen(element, 'error', () => {
      if (currentAttempt !== attemptId) return
      teardown()
      setState('error', '视频流加载失败，请检查推流状态')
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
    playWhenAllowed(element)
  })
  instance.on(Events.ERROR, (_event: string, data: ErrorData) => {
    if (currentAttempt !== attemptId || !data.fatal) return
    teardown()
    setState('error', '视频流暂不可用，请确认推流已启动')
  })
  instance.attachMedia(element)
  instance.loadSource(source)
}

function retry() {
  void initialize()
}

watch(() => props.src, initialize, { immediate: true })
onBeforeUnmount(teardown)
defineExpose({ retry })
</script>

<template>
  <div class="hls-player" :data-state="state">
    <video ref="video" controls playsinline :muted="muted" />

    <div v-if="state === 'idle'" class="player-overlay">
      <VideoOff :size="34" aria-hidden="true" />
      <p>请选择可用摄像头</p>
    </div>

    <div v-else-if="state === 'loading'" class="player-overlay" aria-live="polite">
      <span class="player-spinner" aria-hidden="true" />
      <p>正在连接视频流</p>
    </div>

    <div v-else-if="state === 'error'" class="player-overlay" role="alert">
      <VideoOff :size="34" aria-hidden="true" />
      <p>{{ errorMessage }}</p>
      <el-button
        v-permission="'safety:monitor:view'"
        class="retry-button"
        type="primary"
        :icon="RefreshCw"
        @click="retry"
      >
        重新加载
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
