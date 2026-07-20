<script setup lang="ts">
import { computed } from 'vue'
import { Radio } from 'lucide-vue-next'
import CraneModelViewer from '@/components/tower-crane/CraneModelViewer.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import type { MetricDefinition, TelemetryLatest } from '@/types/deviceMonitoring'
import { towerCraneMotionFromTelemetry } from '@/utils/towerCraneMotion'

const props = defineProps<{
  deviceName?: string
  deviceCode?: string
  onlineStatus?: string
  lastDataAt?: string
  latest?: TelemetryLatest
  definitions: MetricDefinition[]
}>()

const motion = computed(() =>
  towerCraneMotionFromTelemetry(props.latest?.payload, props.definitions),
)

const dataTime = computed(() =>
  props.lastDataAt?.replace('T', ' ').slice(0, 19) || '--',
)
</script>

<template>
  <section class="tower-live card">
    <header>
      <div class="device-heading">
        <strong>{{ deviceName || '暂无塔吊设备' }}</strong>
        <span>{{ deviceCode || '--' }} · 最近数据 {{ dataTime }}</span>
      </div>
      <div class="live-state">
        <Radio :size="15" />
        <span>{{ motion.complete ? '实时遥测驱动' : '等待动画遥测' }}</span>
        <StatusTag :status="onlineStatus || 'OFFLINE'" />
      </div>
    </header>

    <div class="model-stage">
      <CraneModelViewer
        compact
        :boom-angle="motion.boomAngle"
        :trolley-position="motion.trolleyPosition"
        :hook-height="motion.hookHeight"
      />
      <div v-if="!motion.complete" class="telemetry-missing">
        <strong>尚未收到完整动画遥测</strong>
        <span>{{ motion.missingMetrics.join(' · ') }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tower-live {
  min-width: 0;
  overflow: hidden;
}

.tower-live > header {
  min-height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 18px;
  border-bottom: 1px solid var(--color-border);
}

.device-heading {
  min-width: 0;
}

.device-heading strong,
.device-heading span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.device-heading strong {
  font-size: 16px;
  font-weight: 600;
}

.device-heading span {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.live-state {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 7px;
  color: var(--color-primary);
  font-size: 12px;
}

.model-stage {
  position: relative;
  min-height: 392px;
  background: #132238;
}

.telemetry-missing {
  position: absolute;
  z-index: 4;
  left: 14px;
  bottom: 38px;
  max-width: calc(100% - 28px);
  padding: 9px 11px;
  color: #dbeafe;
  background: rgb(11 31 58 / 88%);
  border: 1px solid rgb(148 163 184 / 24%);
  border-radius: 6px;
  pointer-events: none;
}

.telemetry-missing strong,
.telemetry-missing span {
  display: block;
}

.telemetry-missing strong {
  font-size: 12px;
  font-weight: 500;
}

.telemetry-missing span {
  margin-top: 3px;
  color: #8fa5bd;
  font-size: 10px;
}

@media (max-width: 760px) {
  .tower-live > header {
    align-items: flex-start;
    flex-direction: column;
    justify-content: center;
    padding: 10px 14px;
  }

  .model-stage {
    min-height: 340px;
  }
}
</style>
