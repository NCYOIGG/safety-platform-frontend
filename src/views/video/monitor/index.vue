<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RefreshCw, Search, ShieldCheck, Video } from 'lucide-vue-next'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import CameraGrid from '@/components/CameraGrid/CameraGrid.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import type { AiTaskLoadState, CameraGridMode, CameraGridSlot } from '@/components/CameraGrid/types'
import { cameraApi, type CameraStream, type PlaybackInfo } from '@/api/safety/camera'
import { aiTaskApi, type AiTask } from '@/api/safety/aiTask'
import { evidenceApi, type EvidenceSubjectKind, type RiskEvidence } from '@/api/safety/evidence'
import { useAuthStore } from '@/stores/auth'
import {
  formatConfidence,
  formatDateTime,
  formatEventDuration,
  riskTypeLabels,
} from '@/utils/safetyLabels'

defineOptions({ name: 'VideoMonitorView' })

const router = useRouter()
const auth = useAuthStore()
const cameras = ref<CameraStream[]>([])
const aiTasks = ref<AiTask[]>([])
const aiResults = ref<RiskEvidence[]>([])
const keyword = ref('')
const loading = ref(false)
const aiLoading = ref(false)
const aiTaskLoadState = ref<AiTaskLoadState>('LOADING')
const layoutMode = ref<CameraGridMode>(1)
const activeSlot = ref(0)
const slots = reactive<CameraGridSlot[]>(
  Array.from({ length: 4 }, (_, id) => ({ id, loading: false })),
)
const slotRequestTokens = [0, 0, 0, 0]
const layoutOptions = [
  { label: '单画面', value: 1 },
  { label: '四宫格', value: 4 },
]

const filteredCameras = computed(() => {
  const value = keyword.value.trim().toLowerCase()
  if (!value) return cameras.value
  return cameras.value.filter((camera) =>
    `${camera.deviceName} ${camera.deviceCode} ${camera.siteName}`.toLowerCase().includes(value),
  )
})

const activeCamera = computed(() => slots[activeSlot.value]?.camera)
const canViewEvidence = computed(() => auth.hasPermission('safety:evidence:list'))
const canViewAiTasks = computed(
  () => auth.hasPermission('safety:ai-config:view') || auth.hasPermission('safety:monitor:view'),
)
const monitorLoading = computed(() => loading.value || aiTaskLoadState.value === 'LOADING')
let aiRequestSequence = 0

function cameraSlotIndex(cameraId: number) {
  return slots.slice(0, layoutMode.value).findIndex((slot) => slot.camera?.id === cameraId)
}

function bumpSlotToken(slotId: number) {
  const token = (slotRequestTokens[slotId] ?? 0) + 1
  slotRequestTokens[slotId] = token
  return token
}

function clearSlot(slotId: number) {
  const slot = slots[slotId]
  if (!slot) return
  bumpSlotToken(slotId)
  Object.assign(slot, {
    camera: undefined,
    playback: undefined,
    loading: false,
    error: undefined,
  })
}

async function assignCameraToSlot(slotId: number, camera: CameraStream) {
  const slot = slots[slotId]
  if (!slot) return

  const requestToken = bumpSlotToken(slotId)
  Object.assign(slot, {
    camera,
    playback: undefined,
    loading: true,
    error: undefined,
  })

  try {
    const result: PlaybackInfo = await cameraApi.playback(camera.id)
    if (slotRequestTokens[slotId] !== requestToken || slot.camera?.id !== camera.id) return
    slot.playback = result
  } catch {
    if (slotRequestTokens[slotId] !== requestToken || slot.camera?.id !== camera.id) return
    slot.error = '播放地址获取失败，请稍后重试'
  } finally {
    if (slotRequestTokens[slotId] === requestToken) slot.loading = false
  }
}

async function selectCamera(camera: CameraStream) {
  const assignedSlot = cameraSlotIndex(camera.id)
  if (assignedSlot >= 0) {
    if (assignedSlot !== activeSlot.value) {
      activeSlot.value = assignedSlot
      ElMessage.info(`该摄像头已在画面 ${assignedSlot + 1} 中显示`)
    }
    const slot = slots[assignedSlot]
    if (slot && !slot.playback && !slot.loading) await assignCameraToSlot(assignedSlot, camera)
    return
  }

  await assignCameraToSlot(activeSlot.value, camera)
}

function activateSlot(slotId: number) {
  if (slotId < layoutMode.value) activeSlot.value = slotId
}

function reloadSlot(slotId: number) {
  const camera = slots[slotId]?.camera
  if (camera) void assignCameraToSlot(slotId, camera)
}

function collapseToActiveSlot() {
  const sourceSlotId = activeSlot.value
  if (sourceSlotId === 0) {
    for (let slotId = 1; slotId < slots.length; slotId += 1) clearSlot(slotId)
    activeSlot.value = 0
    return
  }

  const source = slots[sourceSlotId]
  const preserved = source
    ? {
        camera: source.camera,
        playback: source.playback,
        error: source.error,
        wasLoading: source.loading,
      }
    : undefined

  for (let slotId = 0; slotId < slots.length; slotId += 1) clearSlot(slotId)
  activeSlot.value = 0

  const target = slots[0]
  if (!target || !preserved?.camera) return
  Object.assign(target, {
    camera: preserved.camera,
    playback: preserved.playback,
    loading: false,
    error: preserved.error,
  })
  if (preserved.wasLoading) void assignCameraToSlot(0, preserved.camera)
}

function changeLayout(value: string | number | boolean | undefined) {
  const nextMode: CameraGridMode = Number(value) === 4 ? 4 : 1
  if (nextMode === layoutMode.value) return
  if (nextMode === 1) collapseToActiveSlot()
  layoutMode.value = nextMode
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

    for (const slot of slots) {
      if (!slot.camera) continue
      const currentCamera = cameras.value.find((camera) => camera.id === slot.camera?.id)
      if (currentCamera) slot.camera = currentCamera
      else clearSlot(slot.id)
    }

    if (!slots.slice(0, layoutMode.value).some((slot) => slot.camera) && cameras.value[0]) {
      activeSlot.value = 0
      await assignCameraToSlot(0, cameras.value[0])
    }
  } finally {
    loading.value = false
  }
}

async function loadAiTasks() {
  if (!canViewAiTasks.value) {
    aiTasks.value = []
    aiTaskLoadState.value = 'RESTRICTED'
    return
  }

  aiTaskLoadState.value = 'LOADING'
  try {
    aiTasks.value = await aiTaskApi.list()
    aiTaskLoadState.value = 'READY'
  } catch {
    aiTasks.value = []
    aiTaskLoadState.value = 'UNAVAILABLE'
  }
}

async function loadMonitor() {
  await Promise.allSettled([loadCameras(), loadAiTasks()])
}

async function loadAiResults() {
  const cameraId = activeCamera.value?.id
  const sequence = ++aiRequestSequence
  if (!cameraId || !canViewEvidence.value) {
    aiResults.value = []
    aiLoading.value = false
    return
  }
  aiLoading.value = true
  try {
    const result = await evidenceApi.list({ cameraId, page: 1, size: 6 })
    if (sequence === aiRequestSequence && activeCamera.value?.id === cameraId) {
      aiResults.value = result.records
    }
  } catch {
    if (sequence === aiRequestSequence) aiResults.value = []
  } finally {
    if (sequence === aiRequestSequence) aiLoading.value = false
  }
}

function openEvidence(id: number) {
  void router.push({ path: '/risk/evidence', query: { evidenceId: String(id) } })
}

function eventStart(item: RiskEvidence) {
  return item.firstDetectedAt || item.detectedAt
}

function eventEnd(item: RiskEvidence) {
  return item.lastDetectedAt || item.detectedAt
}

function eventRange(item: RiskEvidence) {
  const start = eventStart(item)
  const end = eventEnd(item)
  return start === end
    ? formatDateTime(start)
    : `${formatDateTime(start)} 至 ${formatDateTime(end)}`
}

function eventDuration(item: RiskEvidence) {
  return formatEventDuration(eventStart(item), eventEnd(item))
}

const subjectKindLabels: Record<EvidenceSubjectKind, string> = {
  PERSON: '匿名人员',
  FIRE_SOURCE: '火源',
  REGION: '区域目标',
}

function subjectLabel(item: RiskEvidence) {
  const kind = item.subjectKind || (item.riskType === 'OPEN_FLAME' ? 'FIRE_SOURCE' : 'PERSON')
  return subjectKindLabels[kind]
}

onMounted(loadMonitor)
watch(() => activeCamera.value?.id, loadAiResults)
</script>

<template>
  <div class="page monitor-page">
    <PageHeader title="视频监控" description="查看施工现场摄像头实时视频状态">
      <el-button
        v-permission="'safety:monitor:view'"
        :icon="RefreshCw"
        :loading="monitorLoading"
        @click="loadMonitor"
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
              :class="{
                active: activeCamera?.id === camera.id,
                assigned: cameraSlotIndex(camera.id) >= 0,
              }"
              :aria-pressed="activeCamera?.id === camera.id"
              @click="selectCamera(camera)"
            >
              <span class="camera-icon"><Video :size="17" aria-hidden="true" /></span>
              <span class="camera-copy">
                <strong>{{ camera.deviceName }}</strong>
                <small>{{ camera.siteName }}</small>
              </span>
              <span class="camera-state">
                <span v-if="cameraSlotIndex(camera.id) >= 0" class="assignment-badge">
                  {{ cameraSlotIndex(camera.id) + 1 }}
                </span>
                <span
                  class="stream-dot"
                  :class="camera.streamStatus === 'ONLINE' ? 'online' : 'offline'"
                  :title="camera.streamStatus === 'ONLINE' ? '在线' : '离线'"
                />
              </span>
            </button>
            <el-empty
              v-if="!loading && filteredCameras.length === 0"
              :image-size="64"
              description="暂无可用摄像头"
            />
          </div>
        </section>

        <section class="video-stage" aria-label="实时视频">
          <header class="video-toolbar">
            <div class="video-title">
              <strong>实时画面</strong>
              <span>活动画面 {{ activeSlot + 1 }} · 最多同时显示 4 路</span>
            </div>
            <div class="video-actions">
              <el-segmented
                class="video-layout-control"
                :model-value="layoutMode"
                :options="layoutOptions"
                aria-label="视频布局模式"
                @update:model-value="changeLayout"
              />
            </div>
          </header>
          <div class="video-surface">
            <CameraGrid
              :mode="layoutMode"
              :slots="slots"
              :active-slot="activeSlot"
              :ai-tasks="aiTasks"
              :ai-task-load-state="aiTaskLoadState"
              @update:active-slot="activateSlot"
              @reload="reloadSlot"
            />
          </div>
        </section>

        <aside class="monitor-panel ai-panel" aria-label="AI 识别结果">
          <header class="panel-header">
            <div>
              <h2>AI 识别结果</h2>
              <span>{{ activeCamera?.deviceName || '未选择摄像头' }}</span>
            </div>
            <el-tooltip v-if="canViewEvidence" content="刷新识别结果" placement="top">
              <button
                type="button"
                class="panel-icon-button"
                aria-label="刷新识别结果"
                @click="loadAiResults"
              >
                <RefreshCw :size="16" aria-hidden="true" />
              </button>
            </el-tooltip>
          </header>
          <div v-if="!canViewEvidence" class="ai-empty">
            <span class="ai-empty-icon"><ShieldCheck :size="34" aria-hidden="true" /></span>
            <strong>无风险证据查看权限</strong>
          </div>
          <div v-else-if="aiLoading" v-loading="true" class="ai-empty" />
          <div v-else-if="aiResults.length" class="ai-result-list">
            <button
              v-for="item in aiResults"
              :key="item.id"
              type="button"
              class="ai-result-item"
              @click="openEvidence(item.id)"
            >
              <span class="result-topline">
                <strong>{{ riskTypeLabels[item.riskType] }}</strong>
                <span class="result-statuses">
                  <StatusTag :status="item.activityStatus || 'ENDED'" />
                  <StatusTag :status="item.status" />
                </span>
              </span>
              <span class="result-window">{{ eventRange(item) }}</span>
              <small>
                持续 {{ eventDuration(item) }} · 命中 {{ item.occurrenceCount ?? 1 }} 次 ·
                最高置信度 {{ formatConfidence(item.confidence) }} · {{ subjectLabel(item) }}
              </small>
            </button>
          </div>
          <div v-else class="ai-empty">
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
  grid-template-columns: 240px minmax(520px, 1fr) 304px;
  gap: 16px;
  min-width: 1096px;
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

.panel-icon-button {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  place-items: center;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  color: var(--color-text-secondary);
  background: #fff;
  cursor: pointer;
}

.panel-icon-button:hover,
.panel-icon-button:focus-visible {
  color: var(--color-primary);
  border-color: #b6d4fe;
  outline: none;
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
  grid-template-columns: 32px minmax(0, 1fr) auto;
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

.camera-item.assigned:not(.active) {
  background: #f8fbff;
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

.camera-state {
  display: flex;
  align-items: center;
  gap: 7px;
}

.assignment-badge {
  display: inline-grid;
  width: 20px;
  height: 20px;
  place-items: center;
  border-radius: 4px;
  color: var(--color-primary);
  font-size: 11px;
  font-weight: 600;
  background: #eaf3ff;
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

.video-layout-control {
  --el-segmented-bg-color: rgba(255, 255, 255, 0.12);
  --el-segmented-item-selected-bg-color: #fff;
  --el-segmented-item-selected-color: #12345b;
  min-width: 148px;
}

.video-surface {
  min-height: 292px;
  padding: 10px;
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

.ai-result-list {
  min-height: 428px;
  max-height: calc(100vh - 228px);
  overflow-y: auto;
  padding: 8px 0;
}

.ai-result-item {
  display: block;
  width: 100%;
  padding: 12px 14px;
  border: 0;
  border-bottom: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  text-align: left;
  background: #fff;
  cursor: pointer;
}

.ai-result-item:hover,
.ai-result-item:focus-visible {
  outline: none;
  background: #f6faff;
}

.result-topline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 7px;
}

.result-topline strong {
  overflow: hidden;
  color: var(--color-text-primary);
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.result-statuses {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 5px;
}

.result-window {
  line-height: 1.5;
  white-space: normal !important;
}

.ai-result-item > span:not(.result-topline),
.ai-result-item small {
  display: block;
  overflow: hidden;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ai-result-item small {
  margin-top: 5px;
  color: var(--color-text-muted);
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

  .ai-result-list {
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

  .ai-result-list {
    min-height: 160px;
    max-height: 360px;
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

@media (max-width: 599px) {
  .video-toolbar {
    min-height: 0;
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
    padding: 12px;
  }

  .video-actions {
    margin-left: 0;
  }

  .video-layout-control {
    width: 100%;
  }
}
</style>
