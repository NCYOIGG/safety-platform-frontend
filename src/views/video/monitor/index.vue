<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Maximize2, RefreshCw, Search, ShieldCheck, Video } from 'lucide-vue-next'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import HlsPlayer from '@/components/HlsPlayer/HlsPlayer.vue'
import { cameraApi, type CameraStream, type PlaybackInfo } from '@/api/safety/camera'

defineOptions({ name: 'VideoMonitorView' })

const cameras = ref<CameraStream[]>([])
const selectedId = ref<number>()
const playback = ref<PlaybackInfo>()
const keyword = ref('')
const loading = ref(false)
const playbackLoading = ref(false)
const stage = ref<HTMLElement>()

const filteredCameras = computed(() => {
  const value = keyword.value.trim().toLowerCase()
  if (!value) return cameras.value
  return cameras.value.filter((camera) =>
    `${camera.deviceName} ${camera.deviceCode} ${camera.siteName}`.toLowerCase().includes(value),
  )
})

const selectedCamera = computed(() =>
  cameras.value.find((camera) => camera.id === selectedId.value),
)

async function selectCamera(camera: CameraStream) {
  selectedId.value = camera.id
  playback.value = undefined
  playbackLoading.value = true
  try {
    playback.value = await cameraApi.playback(camera.id)
  } finally {
    playbackLoading.value = false
  }
}

async function loadCameras() {
  loading.value = true
  try {
    const result = await cameraApi.list({
      page: 1,
      size: 200,
      enabledStatus: 'ENABLED',
      streamStatus: '',
    })
    cameras.value = result.records
    const nextCamera =
      cameras.value.find((camera) => camera.id === selectedId.value) || cameras.value[0]
    if (nextCamera) await selectCamera(nextCamera)
    else {
      selectedId.value = undefined
      playback.value = undefined
    }
  } finally {
    loading.value = false
  }
}

async function enterFullscreen() {
  if (stage.value?.requestFullscreen) await stage.value.requestFullscreen()
}

onMounted(loadCameras)
</script>

<template>
  <div class="page monitor-page">
    <PageHeader title="视频监控" description="查看施工现场摄像头实时视频状态">
      <el-button
        v-permission="'safety:monitor:view'"
        :icon="RefreshCw"
        :loading="loading"
        @click="loadCameras"
      >
        刷新列表
      </el-button>
    </PageHeader>

    <div class="monitor-scroll">
      <div class="monitor-grid">
        <section class="monitor-panel camera-panel" aria-label="摄像头列表">
          <header class="panel-header">
            <div>
              <h2>摄像头列表</h2>
              <span>{{ cameras.length }} 台</span>
            </div>
          </header>
          <div class="camera-search">
            <el-input v-model="keyword" clearable placeholder="搜索摄像头或场地">
              <template #prefix><Search :size="15" aria-hidden="true" /></template>
            </el-input>
          </div>
          <div v-loading="loading" class="camera-list">
            <button
              v-for="camera in filteredCameras"
              :key="camera.id"
              type="button"
              class="camera-item"
              :class="{ active: selectedId === camera.id }"
              :aria-pressed="selectedId === camera.id"
              @click="selectCamera(camera)"
            >
              <span class="camera-icon"><Video :size="17" aria-hidden="true" /></span>
              <span class="camera-copy">
                <strong>{{ camera.deviceName }}</strong>
                <small>{{ camera.siteName }}</small>
              </span>
              <span
                class="stream-dot"
                :class="camera.streamStatus === 'ONLINE' ? 'online' : 'offline'"
                :title="camera.streamStatus === 'ONLINE' ? '在线' : '离线'"
              />
            </button>
            <el-empty
              v-if="!loading && filteredCameras.length === 0"
              :image-size="64"
              description="暂无可用摄像头"
            />
          </div>
        </section>

        <section ref="stage" class="video-stage" aria-label="实时视频">
          <header class="video-toolbar">
            <div class="video-title">
              <strong>{{ selectedCamera?.deviceName || '未选择摄像头' }}</strong>
              <span>{{ selectedCamera?.siteName || '请选择左侧摄像头' }}</span>
            </div>
            <div class="video-actions">
              <StatusTag v-if="playback" :status="playback.streamStatus" />
              <el-tooltip content="全屏播放" placement="top">
                <el-button
                  v-permission="'safety:monitor:view'"
                  class="icon-button"
                  :icon="Maximize2"
                  circle
                  :disabled="!selectedCamera"
                  aria-label="全屏播放"
                  @click="enterFullscreen"
                />
              </el-tooltip>
            </div>
          </header>
          <div v-loading="playbackLoading" class="video-surface">
            <HlsPlayer :src="playback?.playbackUrl || ''" />
          </div>
        </section>

        <aside class="monitor-panel ai-panel" aria-label="AI 识别结果">
          <header class="panel-header">
            <div>
              <h2>AI 识别结果</h2>
              <span>实时</span>
            </div>
          </header>
          <div class="ai-empty">
            <span class="ai-empty-icon"><ShieldCheck :size="34" aria-hidden="true" /></span>
            <strong>当前暂无识别结果</strong>
          </div>
        </aside>
      </div>
    </div>
  </div>
</template>

<style scoped>
.monitor-page {
  min-width: 0;
}

.monitor-scroll {
  width: 100%;
  overflow-x: auto;
  padding-bottom: 4px;
}

.monitor-grid {
  display: grid;
  grid-template-columns: 240px minmax(520px, 1fr) 280px;
  gap: 16px;
  min-width: 1072px;
  align-items: start;
}

.monitor-panel,
.video-stage {
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: var(--color-card);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.035);
}

.panel-header,
.video-toolbar {
  display: flex;
  min-height: 58px;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  border-bottom: 1px solid var(--color-border);
}

.panel-header > div,
.video-title {
  min-width: 0;
}

.panel-header h2 {
  margin: 0;
  color: var(--color-text-primary);
  font-size: 16px;
  font-weight: 600;
}

.panel-header span,
.video-title span {
  display: block;
  margin-top: 3px;
  overflow: hidden;
  color: var(--color-text-secondary);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.camera-search {
  padding: 12px;
  border-bottom: 1px solid var(--color-border);
}

.camera-list {
  min-height: 430px;
  max-height: calc(100vh - 286px);
  overflow-y: auto;
  padding: 8px 0;
}

.camera-item {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) 8px;
  gap: 10px;
  width: 100%;
  min-height: 58px;
  align-items: center;
  padding: 8px 14px 8px 11px;
  border: 0;
  border-left: 3px solid transparent;
  color: var(--color-text-primary);
  text-align: left;
  background: transparent;
  cursor: pointer;
}

.camera-item:hover {
  background: #f6faff;
}

.camera-item.active {
  border-left-color: var(--color-primary);
  color: var(--color-primary);
  background: #eaf3ff;
}

.camera-item:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: -2px;
}

.camera-icon {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border-radius: 6px;
  color: var(--color-primary);
  background: #eef6ff;
}

.camera-copy {
  min-width: 0;
}

.camera-copy strong,
.camera-copy small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.camera-copy strong {
  font-size: 14px;
  font-weight: 600;
}

.camera-copy small {
  margin-top: 5px;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.stream-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.stream-dot.online {
  background: var(--color-success);
}

.stream-dot.offline {
  background: var(--color-offline);
}

.video-stage {
  background: #0b1f3a;
}

.video-toolbar {
  color: #fff;
  border-bottom-color: rgba(255, 255, 255, 0.12);
  background: #12345b;
}

.video-title strong {
  display: block;
  overflow: hidden;
  font-size: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.video-title span {
  color: #bfcee0;
}

.video-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 10px;
  margin-left: 16px;
}

.icon-button {
  width: 34px;
  height: 34px;
}

.video-surface {
  min-height: 292px;
}

.ai-panel {
  min-height: 488px;
}

.ai-empty {
  display: flex;
  min-height: 428px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 24px;
  color: var(--color-text-secondary);
  text-align: center;
}

.ai-empty strong {
  color: var(--color-text-primary);
  font-size: 14px;
  font-weight: 500;
}

.ai-empty-icon {
  display: grid;
  width: 64px;
  height: 64px;
  place-items: center;
  border-radius: 50%;
  color: var(--color-cyan);
  background: #ecfbfb;
}

@media (max-height: 820px) {
  .camera-list {
    min-height: 360px;
  }

  .ai-panel {
    min-height: 418px;
  }

  .ai-empty {
    min-height: 358px;
  }
}

@media (max-width: 1199px) {
  .monitor-scroll {
    overflow-x: visible;
  }

  .monitor-grid {
    grid-template-columns: 220px minmax(0, 1fr);
    min-width: 0;
  }

  .ai-panel {
    grid-column: 1 / -1;
    min-height: 220px;
  }

  .ai-empty {
    min-height: 160px;
  }
}

@media (max-width: 899px) {
  .monitor-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .ai-panel {
    grid-column: auto;
  }

  .camera-list {
    min-height: 240px;
    max-height: 360px;
  }
}
</style>
