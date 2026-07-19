<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { AlertTriangle, CheckCircle2, CircleAlert, RefreshCw, ShieldAlert } from 'lucide-vue-next'
import { deviceApi, type Device } from '@/api/resource/device'
import { siteApi } from '@/api/resource/site'
import { deviceMonitoringApi } from '@/api/deviceMonitoring'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import EmptyState from '@/components/environment/EmptyState.vue'
import DeviceAlarmDrawer from '@/components/device-monitoring/DeviceAlarmDrawer.vue'
import { useDeviceMonitoringSocket } from '@/composables/useDeviceMonitoringSocket'
import { DEVICE_MONITOR_CONFIGS, metricPresentation } from '@/config/deviceMonitoring'
import type { OptionItem } from '@/types/api'
import type { AlarmSummary, DeviceAlarm, DeviceMonitorType, MonitoringEvent } from '@/types/deviceMonitoring'

const sites = ref<OptionItem[]>([])
const devices = ref<Device[]>([])
const alarms = ref<DeviceAlarm[]>([])
const total = ref(0)
const loading = ref(false)
const drawerOpen = ref(false)
const selectedAlarmId = ref<number>()
const summary = ref<AlarmSummary>({ total: 0, open: 0, recovered: 0, closed: 0, warning: 0, serious: 0, critical: 0 })
const query = reactive({ siteId: undefined as number | undefined, deviceId: undefined as number | undefined, status: '', level: '', page: 1, size: 20 })

const summaryCards = computed(() => [
  { label: '全部报警', value: summary.value.total, icon: ShieldAlert, color: '#1677ff' },
  { label: '待确认处理', value: summary.value.open, icon: CircleAlert, color: '#f59e0b' },
  { label: '严重及危险', value: summary.value.serious + summary.value.critical, icon: AlertTriangle, color: '#ef4444' },
  { label: '指标已恢复', value: summary.value.recovered, icon: RefreshCw, color: '#22c55e' },
  { label: '已闭环处理', value: summary.value.closed, icon: CheckCircle2, color: '#64748b' },
])

const { connected, connect, subscribe } = useDeviceMonitoringSocket(handlePush)

function dateTime(value?: string) { return value ? value.replace('T', ' ').slice(0, 19) : '--' }

function deviceName(id: number) { return devices.value.find((device) => device.id === id)?.deviceName || `设备 ${id}` }

function metricName(alarm: DeviceAlarm) {
  const device = devices.value.find((item) => item.id === alarm.deviceId)
  const type = Object.keys(DEVICE_MONITOR_CONFIGS).find((code) => device?.deviceTypeName === DEVICE_MONITOR_CONFIGS[code as DeviceMonitorType].shortName || device?.deviceTypeName.includes(DEVICE_MONITOR_CONFIGS[code as DeviceMonitorType].shortName)) as DeviceMonitorType | undefined
  return type ? metricPresentation(type, alarm.metricCode)?.name || alarm.metricCode : alarm.metricCode
}

async function initialize() {
  sites.value = await siteApi.options()
  query.siteId = sites.value[0]?.id
  await changeSite()
  connect()
}

async function changeSite() {
  query.deviceId = undefined
  query.page = 1
  if (!query.siteId) return
  const result = await deviceApi.list({ siteId: query.siteId, page: 1, size: 100 })
  devices.value = result.records
  subscribe({ deviceIds: [], siteIds: [query.siteId] })
  await load()
}

async function load() {
  if (!query.siteId) return
  loading.value = true
  try {
    const [page, counts] = await Promise.all([
      deviceMonitoringApi.alarms({ ...query, status: query.status || undefined, level: query.level || undefined }),
      deviceMonitoringApi.alarmSummary(query.siteId),
    ])
    alarms.value = page.records
    total.value = page.total
    summary.value = counts
  } finally { loading.value = false }
}

function reset() {
  query.deviceId = undefined; query.status = ''; query.level = ''; query.page = 1
  void load()
}

function showAlarm(id: number) { selectedAlarmId.value = id; drawerOpen.value = true }

function handlePush(event: MonitoringEvent) {
  if (event.siteId === query.siteId && event.type.startsWith('ALARM_')) void load()
}

onMounted(() => void initialize())
</script>

<template>
  <div class="page alarm-center-page">
    <PageHeader title="设备告警中心" description="统一跟踪设备阈值报警、风险升级、恢复和处置闭环。">
      <div class="header-actions"><span class="live-indicator" :class="{ connected }"><i></i>{{ connected ? '实时告警已连接' : '轮询更新中' }}</span><el-button :loading="loading" @click="load"><RefreshCw :size="16" />刷新报警</el-button></div>
    </PageHeader>

    <section class="alarm-summary-grid">
      <article v-for="item in summaryCards" :key="item.label" class="card">
        <div :style="{ color: item.color, backgroundColor: `${item.color}12` }"><component :is="item.icon" :size="21" /></div>
        <span>{{ item.label }}</span><strong :style="{ color: item.color }">{{ item.value }}</strong>
      </article>
    </section>

    <section class="card search-card">
      <el-form inline>
        <el-form-item label="施工场地"><el-select v-model="query.siteId" filterable style="width: 210px" @change="changeSite"><el-option v-for="site in sites" :key="site.id" :label="site.name" :value="site.id" /></el-select></el-form-item>
        <el-form-item label="监测设备"><el-select v-model="query.deviceId" clearable filterable placeholder="全部设备" style="width: 210px"><el-option v-for="device in devices" :key="device.id" :label="`${device.deviceName} · ${device.deviceCode}`" :value="device.id" /></el-select></el-form-item>
        <el-form-item label="风险等级"><el-select v-model="query.level" clearable placeholder="全部等级" style="width: 125px"><el-option label="预警" value="WARNING" /><el-option label="严重" value="SERIOUS" /><el-option label="危险" value="CRITICAL" /></el-select></el-form-item>
        <el-form-item label="处理状态"><el-select v-model="query.status" clearable placeholder="全部状态" style="width: 135px"><el-option label="待处理" value="OPEN" /><el-option label="已恢复" value="RECOVERED" /><el-option label="已关闭" value="CLOSED" /></el-select></el-form-item>
        <el-form-item><el-button type="primary" :loading="loading" @click="query.page = 1; load()">查询</el-button><el-button @click="reset">重置</el-button></el-form-item>
      </el-form>
    </section>

    <section class="card table-card alarm-table">
      <div class="table-actions"><div><b>设备报警记录</b><span class="muted"> 共 {{ total }} 条</span></div><span class="muted">红色仅表示严重或危险风险</span></div>
      <el-table v-if="alarms.length" v-loading="loading" :data="alarms" stripe @row-click="(row: DeviceAlarm) => showAlarm(row.id)">
        <el-table-column prop="id" label="报警编号" width="92" />
        <el-table-column label="设备" min-width="180"><template #default="scope"><div class="device-cell"><b>{{ deviceName(scope.row.deviceId) }}</b><span>{{ scope.row.deviceCode }}</span></div></template></el-table-column>
        <el-table-column label="监测指标" min-width="150"><template #default="scope">{{ metricName(scope.row) }}</template></el-table-column>
        <el-table-column label="风险等级" width="100"><template #default="scope"><StatusTag :status="scope.row.level" /></template></el-table-column>
        <el-table-column prop="peakValue" label="峰值" width="95" />
        <el-table-column label="触发次数" width="95"><template #default="scope">{{ scope.row.mergeCount + 1 }}</template></el-table-column>
        <el-table-column label="处理状态" width="105"><template #default="scope"><StatusTag :status="scope.row.status" /></template></el-table-column>
        <el-table-column label="最近触发" min-width="172"><template #default="scope">{{ dateTime(scope.row.lastTriggeredAt) }}</template></el-table-column>
        <el-table-column label="操作" fixed="right" width="88"><template #default="scope"><el-button link type="primary" @click.stop="showAlarm(scope.row.id)">查看详情</el-button></template></el-table-column>
      </el-table>
      <EmptyState v-else-if="!loading" title="暂无匹配的设备报警" description="当前筛选范围内没有需要展示的报警记录。" />
      <el-pagination v-if="total" v-model:current-page="query.page" v-model:page-size="query.size" :total="total" layout="total, sizes, prev, pager, next" @change="load" />
    </section>

    <DeviceAlarmDrawer v-model:open="drawerOpen" :alarm-id="selectedAlarmId" @changed="load" />
  </div>
</template>

<style scoped>
.header-actions,.live-indicator { display: flex; align-items: center; }.header-actions { gap: 12px; }.live-indicator { gap: 6px; color: var(--color-text-secondary); font-size: 12px; }.live-indicator i { width: 7px; height: 7px; border-radius: 50%; background: var(--color-offline); }.live-indicator.connected { color: #15803d; }.live-indicator.connected i { background: var(--color-success); }
.alarm-summary-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }.alarm-summary-grid article { min-height: 94px; display: grid; grid-template-columns: 42px 1fr; grid-template-rows: 1fr 1fr; column-gap: 11px; align-items: center; padding: 14px; }.alarm-summary-grid article > div { grid-row: 1 / 3; width: 42px; height: 42px; display: grid; place-items: center; border-radius: 8px; }.alarm-summary-grid span { align-self: end; color: var(--color-text-secondary); font-size: 12px; }.alarm-summary-grid strong { align-self: start; margin-top: 3px; font-size: 25px; }
.alarm-table :deep(.el-table__row) { cursor: pointer; }.device-cell b,.device-cell span { display: block; }.device-cell b { font-size: 13px; }.device-cell span { margin-top: 3px; color: var(--color-text-muted); font-size: 11px; }.el-pagination { justify-content: flex-end; margin-top: 16px; }
@media (max-width: 1100px) { .alarm-summary-grid { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 680px) { .alarm-summary-grid { grid-template-columns: repeat(2, 1fr); }.header-actions { flex-wrap: wrap; justify-content: flex-end; } }
</style>
