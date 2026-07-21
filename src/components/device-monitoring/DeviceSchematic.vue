<script setup lang="ts">
import { computed, ref } from 'vue'
import { Radio, RotateCcw, ShieldCheck, TriangleAlert } from 'lucide-vue-next'
import DeviceModelViewer from '@/components/device-monitoring/DeviceModelViewer.vue'
import type { DeviceMonitorConfig } from '@/config/deviceMonitoring'

const props = defineProps<{
  config: DeviceMonitorConfig
  deviceName?: string
  deviceCode?: string
  onlineStatus?: string
  risk: 'NORMAL' | 'WARNING' | 'SERIOUS' | 'CRITICAL'
  lastDataAt?: string
  telemetry?: Record<string, unknown>
}>()

const modelViewer = ref<InstanceType<typeof DeviceModelViewer>>()

const riskText = computed(() => {
  if (props.risk === 'CRITICAL') return '危险'
  if (props.risk === 'SERIOUS') return '严重'
  if (props.risk === 'WARNING') return '预警'
  return '正常'
})
</script>

<template>
  <section class="schematic card" :class="`risk-${risk.toLowerCase()}`">
    <header>
      <div>
        <span>设备运行态势</span>
        <strong>{{ deviceName || `暂无${config.shortName}设备` }}</strong>
      </div>
      <div class="live-state" :class="{ online: onlineStatus === 'ONLINE' }">
        <Radio :size="15" />
        {{ onlineStatus === 'ONLINE' ? '实时连接' : '设备离线' }}
      </div>
    </header>

    <div class="visual-stage" :style="{ '--accent': config.accent }">
      <DeviceModelViewer
        ref="modelViewer"
        :type-code="config.typeCode"
        :accent="config.accent"
        :online="onlineStatus === 'ONLINE'"
        :risk="risk"
        :telemetry="telemetry"
      />
      <button class="model-reset" type="button" title="重置视角" aria-label="重置三维模型视角" @click="modelViewer?.resetView()">
        <RotateCcw :size="16" />
      </button>
      <div class="device-identity">
        <b>{{ deviceCode || '--' }}</b>
        <span>{{ config.shortName }}监测终端</span>
      </div>
    </div>

    <footer>
      <div>
        <component :is="risk === 'NORMAL' ? ShieldCheck : TriangleAlert" :size="18" />
        <span>当前风险</span>
        <b>{{ riskText }}</b>
      </div>
      <div>
        <span>最近数据</span>
        <b>{{ lastDataAt?.replace('T', ' ').slice(0, 19) || '--' }}</b>
      </div>
    </footer>
  </section>
</template>

<style scoped>
.schematic { min-width: 0; overflow: hidden; }
.schematic header { height: 64px; display: flex; align-items: center; justify-content: space-between; padding: 0 18px; border-bottom: 1px solid var(--color-border); }
.schematic header span { display: block; color: var(--color-text-secondary); font-size: 12px; }
.schematic header strong { display: block; margin-top: 4px; font-size: 16px; }
.live-state { display: flex; align-items: center; gap: 6px; color: var(--color-offline); font-size: 12px; }
.live-state.online { color: var(--color-success); }
.visual-stage { --accent: #1677ff; position: relative; min-height: 360px; overflow: hidden; background-color: #10243d; color: #dbeafe; }
.visual-stage::before { content: ''; position: absolute; inset: 0; opacity: .34; background-image: linear-gradient(rgba(148, 163, 184, .08) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, .08) 1px, transparent 1px); background-size: 28px 28px; pointer-events: none; }
.model-reset { position: absolute; z-index: 3; top: 12px; right: 12px; width: 32px; height: 32px; display: grid; place-items: center; border: 1px solid rgba(148, 163, 184, .32); border-radius: 6px; color: #c9d8e8; background: rgba(11, 31, 58, .82); cursor: pointer; }
.model-reset:hover { color: #fff; border-color: color-mix(in srgb, var(--accent) 70%, #fff); }
.model-reset:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.device-identity { position: absolute; z-index: 2; left: 18px; bottom: 16px; pointer-events: none; text-shadow: 0 1px 5px #07182a; }
.device-identity b, .device-identity span { display: block; }
.device-identity b { font-size: 13px; }.device-identity span { margin-top: 3px; color: #a9bed2; font-size: 11px; }
.schematic footer { min-height: 62px; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 0 18px; }
.schematic footer div { display: flex; align-items: center; gap: 7px; font-size: 12px; color: var(--color-text-secondary); }
.schematic footer b { color: var(--color-text-primary); font-weight: 600; }
.risk-warning footer > div:first-child, .risk-serious footer > div:first-child { color: var(--color-warning); }
.risk-critical footer > div:first-child { color: var(--color-danger); }
@media (max-width: 900px) { .visual-stage { min-height: 320px; } }
@media (max-width: 600px) {
  .schematic header { height: auto; min-height: 78px; align-items: flex-start; flex-direction: column; justify-content: center; gap: 7px; padding: 10px 14px; }
  .schematic footer { min-height: 88px; align-items: stretch; flex-direction: column; justify-content: center; gap: 9px; padding: 10px 14px; }
  .schematic footer > div:last-child { justify-content: space-between; }
}
</style>
