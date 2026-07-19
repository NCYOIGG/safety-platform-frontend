<script setup lang="ts">
import { computed } from 'vue'
import { Radio, ShieldCheck, TriangleAlert } from 'lucide-vue-next'
import type { DeviceMonitorConfig } from '@/config/deviceMonitoring'

const props = defineProps<{
  config: DeviceMonitorConfig
  deviceName?: string
  deviceCode?: string
  onlineStatus?: string
  risk: 'NORMAL' | 'WARNING' | 'SERIOUS' | 'CRITICAL'
  lastDataAt?: string
}>()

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
      <div class="axis axis-x"></div>
      <div class="axis axis-y"></div>
      <div class="signal-ring ring-one"></div>
      <div class="signal-ring ring-two"></div>
      <div class="equipment-mark">
        <component :is="config.icon" :size="88" :stroke-width="1.25" />
      </div>
      <span class="point point-a"></span>
      <span class="point point-b"></span>
      <span class="point point-c"></span>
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
.visual-stage { --accent: #1677ff; position: relative; min-height: 330px; display: grid; place-items: center; overflow: hidden; background: #10243d; color: #dbeafe; }
.visual-stage::before { content: ''; position: absolute; inset: 0; opacity: .38; background-image: linear-gradient(rgba(148, 163, 184, .09) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, .09) 1px, transparent 1px); background-size: 28px 28px; }
.axis { position: absolute; background: color-mix(in srgb, var(--accent) 45%, transparent); }
.axis-x { width: 78%; height: 1px; }
.axis-y { width: 1px; height: 74%; }
.signal-ring { position: absolute; border: 1px solid color-mix(in srgb, var(--accent) 58%, transparent); border-radius: 50%; }
.ring-one { width: 210px; height: 210px; }
.ring-two { width: 282px; height: 282px; opacity: .45; }
.equipment-mark { z-index: 1; width: 148px; height: 148px; display: grid; place-items: center; color: var(--accent); border: 1px solid color-mix(in srgb, var(--accent) 55%, transparent); border-radius: 50%; background: rgba(11, 31, 58, .88); box-shadow: 0 0 36px color-mix(in srgb, var(--accent) 17%, transparent); }
.point { position: absolute; z-index: 2; width: 8px; height: 8px; border: 2px solid #10243d; border-radius: 50%; background: var(--accent); }
.point-a { left: 24%; top: 29%; }.point-b { right: 21%; top: 40%; }.point-c { left: 34%; bottom: 20%; }
.device-identity { position: absolute; z-index: 2; left: 18px; bottom: 16px; }
.device-identity b, .device-identity span { display: block; }
.device-identity b { font-size: 13px; }.device-identity span { margin-top: 3px; color: #93a9c1; font-size: 11px; }
.schematic footer { min-height: 62px; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 0 18px; }
.schematic footer div { display: flex; align-items: center; gap: 7px; font-size: 12px; color: var(--color-text-secondary); }
.schematic footer b { color: var(--color-text-primary); font-weight: 600; }
.risk-warning footer > div:first-child, .risk-serious footer > div:first-child { color: var(--color-warning); }
.risk-critical footer > div:first-child { color: var(--color-danger); }
@media (max-width: 900px) { .visual-stage { min-height: 280px; } }
</style>
