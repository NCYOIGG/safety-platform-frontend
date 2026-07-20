<script setup lang="ts">
import { computed } from 'vue'
import { Maximize2, RefreshCw, ShieldCheck, VideoOff } from 'lucide-vue-next'
import HlsPlayer from '@/components/HlsPlayer/HlsPlayer.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import type { AiTask } from '@/api/safety/aiTask'
import type { AiTaskLoadState, CameraGridMode, CameraGridSlot } from './types'

defineOptions({ name: 'CameraGrid' })

const props = defineProps<{
  mode: CameraGridMode
  slots: CameraGridSlot[]
  activeSlot: number
  aiTasks: AiTask[]
  aiTaskLoadState: AiTaskLoadState
}>()

const emit = defineEmits<{
  'update:activeSlot': [slotId: number]
  reload: [slotId: number]
}>()

const visibleSlots = computed(() => props.slots.slice(0, props.mode))
const aiTaskByCamera = computed(
  () => new Map(props.aiTasks.map((task) => [task.cameraId, task] as const)),
)

interface AiStateView {
  label: string
  title: string
  tone: 'success' | 'danger' | 'muted'
}

function aiState(slot: CameraGridSlot): AiStateView {
  if (props.aiTaskLoadState === 'LOADING') {
    return { label: 'AI 状态加载中', title: '正在获取 AI 任务状态', tone: 'muted' }
  }
  if (props.aiTaskLoadState === 'RESTRICTED') {
    return { label: 'AI 状态受限', title: '当前账号无 AI 任务查看权限', tone: 'muted' }
  }
  if (props.aiTaskLoadState === 'UNAVAILABLE') {
    return { label: 'AI 状态不可用', title: 'AI 任务状态暂时无法获取', tone: 'muted' }
  }

  const task = slot.camera ? aiTaskByCamera.value.get(slot.camera.id) : undefined
  if (!task) return { label: 'AI 未配置', title: '该摄像头没有 AI 任务配置', tone: 'muted' }
  if (!task.enabled || task.runtimeStatus === 'STOPPED') {
    return { label: 'AI 已停止', title: '该摄像头的 AI 抽帧任务已停止', tone: 'muted' }
  }
  if (task.runtimeStatus === 'ERROR') {
    return {
      label: 'AI 运行异常',
      title: task.lastError || '该摄像头的 AI 抽帧任务运行异常',
      tone: 'danger',
    }
  }
  if (task.runtimeStatus === 'RUNNING') {
    return { label: 'AI 识别中', title: '正在执行抽帧识别', tone: 'success' }
  }
  return {
    label: 'AI 已启用',
    title: `AI 抽帧任务已启用，间隔 ${task.frameIntervalSeconds} 秒`,
    tone: 'success',
  }
}

function activate(slotId: number) {
  emit('update:activeSlot', slotId)
}

async function enterFullscreen(event: MouseEvent) {
  const tile = (event.currentTarget as HTMLElement).closest<HTMLElement>('.camera-tile')
  if (tile?.requestFullscreen) await tile.requestFullscreen()
}
</script>

<template>
  <div class="camera-grid-scroll">
    <div class="camera-grid" :class="mode === 4 ? 'mode-four' : 'mode-one'" :data-mode="mode">
      <article
        v-for="slot in visibleSlots"
        :key="slot.id"
        class="camera-tile"
        :class="{ active: activeSlot === slot.id }"
        :data-slot-id="slot.id"
        :aria-label="`画面 ${slot.id + 1}${slot.camera ? `：${slot.camera.deviceName}` : ''}`"
        :aria-pressed="activeSlot === slot.id"
        role="button"
        tabindex="0"
        @click="activate(slot.id)"
        @keydown.enter.prevent="activate(slot.id)"
        @keydown.space.prevent="activate(slot.id)"
      >
        <header class="tile-header">
          <div class="tile-copy">
            <span>画面 {{ slot.id + 1 }}</span>
            <strong>{{ slot.camera?.deviceName || '未分配摄像头' }}</strong>
            <small>{{ slot.camera?.siteName || '等待摄像头分配' }}</small>
          </div>
          <div class="tile-actions">
            <span
              v-if="slot.camera"
              class="ai-state"
              :class="`ai-state--${aiState(slot).tone}`"
              :title="aiState(slot).title"
            >
              <ShieldCheck :size="13" aria-hidden="true" />
              {{ aiState(slot).label }}
            </span>
            <StatusTag
              v-if="slot.playback || slot.camera"
              :status="slot.playback?.streamStatus || slot.camera?.streamStatus || 'OFFLINE'"
            />
            <el-tooltip content="全屏播放" placement="top">
              <el-button
                v-permission="'safety:monitor:view'"
                class="tile-icon-button"
                :icon="Maximize2"
                circle
                :disabled="!slot.playback"
                :aria-label="`全屏播放画面 ${slot.id + 1}`"
                @click.stop="enterFullscreen"
              />
            </el-tooltip>
          </div>
        </header>

        <div class="tile-surface">
          <HlsPlayer
            v-if="slot.playback"
            :key="`${slot.id}:${slot.camera?.id ?? 'empty'}`"
            :src="slot.playback.playbackUrl"
          />
          <div v-else v-loading="slot.loading" class="tile-placeholder">
            <VideoOff :size="30" aria-hidden="true" />
            <p v-if="slot.error" role="alert">{{ slot.error }}</p>
            <p v-else-if="slot.loading">正在获取播放地址</p>
            <p v-else>暂无视频源</p>
            <el-button
              v-if="slot.error && slot.camera"
              v-permission="'safety:monitor:view'"
              :icon="RefreshCw"
              type="primary"
              @click.stop="emit('reload', slot.id)"
            >
              重新获取
            </el-button>
          </div>
        </div>
      </article>
    </div>
  </div>
</template>

<style scoped>
.camera-grid-scroll {
  width: 100%;
  overflow-x: auto;
}

.camera-grid {
  display: grid;
  gap: 10px;
  width: 100%;
}

.camera-grid.mode-one {
  grid-template-columns: minmax(0, 1fr);
}

.camera-grid.mode-four {
  grid-template-columns: repeat(2, minmax(270px, 1fr));
  min-width: 560px;
}

.camera-tile {
  min-width: 0;
  overflow: hidden;
  border: 2px solid transparent;
  border-radius: 6px;
  color: #fff;
  background: #071426;
  outline: none;
  transition: border-color 0.15s ease;
}

.camera-tile.active {
  border-color: var(--color-primary);
}

.camera-tile:focus-visible {
  box-shadow: 0 0 0 2px rgba(22, 119, 255, 0.32);
}

.tile-header {
  display: flex;
  min-height: 62px;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 9px 10px 9px 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  background: #12345b;
}

.tile-copy {
  min-width: 0;
}

.tile-copy span,
.tile-copy strong,
.tile-copy small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tile-copy span {
  margin-bottom: 2px;
  color: #7dd3fc;
  font-size: 11px;
}

.tile-copy strong {
  font-size: 14px;
  font-weight: 600;
}

.tile-copy small {
  margin-top: 3px;
  color: #bfcee0;
  font-size: 11px;
}

.tile-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
}

.ai-state {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  white-space: nowrap;
}

.ai-state--success {
  color: #a7f3d0;
}

.ai-state--danger {
  color: #fca5a5;
}

.ai-state--muted {
  color: #cbd5e1;
}

.tile-icon-button {
  width: 30px;
  height: 30px;
}

.tile-surface {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #071426;
}

.tile-surface :deep(.hls-player) {
  height: 100%;
  aspect-ratio: auto;
}

.tile-placeholder {
  display: flex;
  position: absolute;
  inset: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 20px;
  color: #94a3b8;
  text-align: center;
}

.tile-placeholder p {
  margin: 0;
  line-height: 1.5;
}

.mode-four .tile-header {
  min-height: 82px;
  flex-direction: column;
  align-items: stretch;
  gap: 7px;
}

.mode-four .tile-actions {
  justify-content: space-between;
}

@media (prefers-reduced-motion: reduce) {
  .camera-tile {
    transition: none;
  }
}
</style>
