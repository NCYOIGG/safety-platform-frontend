<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import type { EChartsCoreOption } from 'echarts'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  AlertTriangle,
  ArrowUpRight,
  Clock3,
  CloudCog,
  History,
  Play,
  Radio,
  RadioTower,
  RefreshCw,
  Send,
  ServerCog,
  ShieldCheck,
  Square,
  WifiOff,
} from 'lucide-vue-next'
import { deviceApi, type Device } from '@/api/resource/device'
import { deviceTypeApi } from '@/api/resource/deviceType'
import { siteApi } from '@/api/resource/site'
import { deviceMonitoringApi } from '@/api/deviceMonitoring'
import { deviceSimulatorApi, type DeviceSimulatorStatus } from '@/api/deviceSimulator'
import ChartCard from '@/components/ChartCard/ChartCard.vue'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import EmptyState from '@/components/environment/EmptyState.vue'
import DeviceSchematic from '@/components/device-monitoring/DeviceSchematic.vue'
import DeviceAlarmDrawer from '@/components/device-monitoring/DeviceAlarmDrawer.vue'
import TowerCraneLiveViewer from '@/components/device-monitoring/TowerCraneLiveViewer.vue'
import TowerCranePredictionPanel from '@/components/tower-crane/TowerCranePredictionPanel.vue'
import { useDeviceMonitoringSocket } from '@/composables/useDeviceMonitoringSocket'
import {
  DEVICE_MONITOR_CONFIGS,
  displayMetricValue,
  metricLevel,
  type CommandPreset,
} from '@/config/deviceMonitoring'
import type { OptionItem } from '@/types/api'
import type {
  AlarmLevel,
  ConnectionEvent,
  DeviceAlarm,
  DeviceCommand,
  DeviceMonitorType,
  DeviceRealtime,
  MetricDefinition,
  MonitoringEvent,
  TelemetryHistory,
  ThresholdRule,
} from '@/types/deviceMonitoring'

const props = defineProps<{ typeCode: DeviceMonitorType }>()
const config = computed(() => DEVICE_MONITOR_CONFIGS[props.typeCode])
const sites = ref<OptionItem[]>([])
const deviceTypes = ref<OptionItem[]>([])
const devices = ref<Device[]>([])
const selectedSiteId = ref<number>()
const selectedDeviceId = ref<number>()
const realtime = ref<DeviceRealtime | null>(null)
const definitions = ref<MetricDefinition[]>([])
const historyRows = ref<TelemetryHistory[]>([])
const historyTotal = ref(0)
const alarms = ref<DeviceAlarm[]>([])
const alarmTotal = ref(0)
const rules = ref<ThresholdRule[]>([])
const connectionEvents = ref<ConnectionEvent[]>([])
const commands = ref<DeviceCommand[]>([])
const loading = ref(false)
const detailLoading = ref(false)
const activeTab = ref('history')
const selectedMetric = ref(config.value.metrics[0]?.code || '')
const alarmDrawerOpen = ref(false)
const selectedAlarmId = ref<number>()
const commandDialogOpen = ref(false)
const commandLoading = ref(false)
const simulatorStatus = ref<DeviceSimulatorStatus | null>(null)
const simulatorLoading = ref(false)
const selectedPreset = ref<CommandPreset>(config.value.commands[0]!)
const commandForm = reactive({ commandType: selectedPreset.value.type, parameters: JSON.stringify(selectedPreset.value.parameters, null, 2), timeoutSeconds: 10 })
let pollTimer: number | undefined

const selectedDevice = computed(() => devices.value.find((device) => device.id === selectedDeviceId.value))
const latest = computed(() => realtime.value?.latestTelemetry)
const simulatorRunning = computed(() => simulatorStatus.value?.state === 'RUNNING')
const simulatorStateText = computed(() => {
  if (!simulatorStatus.value) return '检查模拟器状态'
  if (simulatorStatus.value.state === 'RUNNING') return '模拟器运行中'
  if (simulatorStatus.value.state === 'STOPPED') return '模拟器已停止'
  return simulatorStatus.value.state === 'ERROR' ? '模拟器状态异常' : '模拟器控制不可用'
})

function matchingRule(metricCode: string) {
  return rules.value.find((rule) => rule.metricCode === metricCode && rule.deviceId === selectedDeviceId.value)
    || rules.value.find((rule) => rule.metricCode === metricCode && rule.deviceTypeCode === props.typeCode && !rule.deviceId)
    || rules.value.find((rule) => rule.metricCode === metricCode && !rule.deviceId && !rule.deviceTypeCode)
}

const metricCards = computed(() => config.value.metrics.map((metric) => {
  const definition = definitions.value.find((item) => item.code === metric.code)
  const value = latest.value?.payload?.[metric.code]
  return {
    ...metric,
    value,
    displayValue: displayMetricValue(value, definition?.scale ?? 2),
    level: metricLevel(value, matchingRule(metric.code)),
  }
}))

const overallRisk = computed<'NORMAL' | AlarmLevel>(() => {
  const openLevels = alarms.value.filter((alarm) => alarm.status === 'OPEN').map((alarm) => alarm.level)
  if (openLevels.includes('CRITICAL')) return 'CRITICAL'
  if (openLevels.includes('SERIOUS')) return 'SERIOUS'
  if (openLevels.includes('WARNING')) return 'WARNING'
  const levels = metricCards.value.map((metric) => metric.level)
  if (levels.includes('CRITICAL')) return 'CRITICAL'
  if (levels.includes('SERIOUS')) return 'SERIOUS'
  if (levels.includes('WARNING')) return 'WARNING'
  return 'NORMAL'
})

const summaryCards = computed(() => [
  { label: '在线设备', value: devices.value.filter((item) => item.onlineStatus === 'ONLINE').length, icon: Radio, color: '#22c55e' },
  { label: '离线设备', value: devices.value.filter((item) => item.onlineStatus !== 'ONLINE').length, icon: WifiOff, color: '#94a3b8' },
  { label: '活动报警', value: alarms.value.filter((item) => item.status === 'OPEN').length, icon: AlertTriangle, color: '#ef4444' },
  { label: '指令待回执', value: commands.value.filter((item) => item.status === 'PENDING' || item.status === 'SENT').length, icon: CloudCog, color: '#1677ff' },
])

const trendOption = computed<EChartsCoreOption>(() => {
  const presentation = config.value.metrics.find((metric) => metric.code === selectedMetric.value)
  const points = [...historyRows.value].reverse()
  return {
    color: [config.value.accent],
    tooltip: { trigger: 'axis', backgroundColor: '#fff', borderColor: '#e5eaf2', textStyle: { color: '#1e293b' } },
    grid: { left: 50, right: 24, top: 34, bottom: 38 },
    xAxis: {
      type: 'category', boundaryGap: false,
      data: points.map((row) => row.deviceTimestamp?.replace('T', ' ').slice(5, 16)),
      axisLine: { lineStyle: { color: '#dbe3ee' } }, axisLabel: { color: '#64748b' },
    },
    yAxis: {
      type: 'value', name: presentation?.unit || '', nameTextStyle: { color: '#94a3b8' },
      axisLabel: { color: '#64748b' }, splitLine: { lineStyle: { color: '#edf1f6' } },
    },
    series: [{
      type: 'line', smooth: true, showSymbol: false, connectNulls: true,
      data: points.map((row) => typeof row.payload[selectedMetric.value] === 'number' ? row.payload[selectedMetric.value] : null),
      lineStyle: { width: 2.5 }, areaStyle: { color: `${config.value.accent}18` },
    }],
  }
})

const { connected: socketConnected, connect: connectSocket, subscribe } = useDeviceMonitoringSocket(handleSocketEvent)

function dateTime(value?: string) {
  return value ? value.replace('T', ' ').slice(0, 19) : '--'
}

function localDateTime(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function connectionText(type: string) {
  return ({ CONNECT: '设备上线', RECONNECT: '设备重连', DISCONNECT: '设备下线', HEARTBEAT_TIMEOUT: '心跳超时' })[type] || type
}

function alarmMetricName(code: string) {
  return config.value.metrics.find((item) => item.code === code)?.name || code
}

async function initialize() {
  loading.value = true
  try {
    const [siteOptions, typeOptions, metricOptions] = await Promise.all([
      siteApi.options(),
      deviceTypeApi.options(),
      deviceMonitoringApi.metrics(props.typeCode),
    ])
    sites.value = siteOptions
    deviceTypes.value = typeOptions
    definitions.value = metricOptions
    await loadInitialDevices()
    if (props.typeCode === 'TOWER_CRANE') await loadSimulatorStatus()
    connectSocket()
  } finally { loading.value = false }
}

async function requestDevices(siteId: number, deviceTypeId: number) {
  return deviceApi.list({ siteId, deviceTypeId, page: 1, size: 100 })
}

function applyDevices(records: Device[]) {
  devices.value = records
  if (!records.some((item) => item.id === selectedDeviceId.value)) {
    selectedDeviceId.value = records[0]?.id
  }
}

async function loadInitialDevices() {
  const type = deviceTypes.value.find((item) => item.code === props.typeCode)
  if (!type) {
    selectedSiteId.value = sites.value[0]?.id
    applyDevices([])
    await loadDetail()
    return
  }

  for (const site of sites.value) {
    const result = await requestDevices(site.id, type.id)
    if (result.records.length) {
      selectedSiteId.value = site.id
      applyDevices(result.records)
      await loadDetail()
      return
    }
  }

  selectedSiteId.value = sites.value[0]?.id
  applyDevices([])
  await loadDetail()
}

async function loadDevices() {
  if (!selectedSiteId.value) return
  const type = deviceTypes.value.find((item) => item.code === props.typeCode)
  if (!type) { applyDevices([]); await loadDetail(); return }
  const result = await requestDevices(selectedSiteId.value, type.id)
  applyDevices(result.records)
  await loadDetail()
}

async function loadDetail() {
  if (!selectedDeviceId.value || !selectedSiteId.value) {
    realtime.value = null; historyRows.value = []; alarms.value = []; commands.value = []; connectionEvents.value = []
    return
  }
  detailLoading.value = true
  const endAt = new Date()
  const startAt = new Date(endAt.getTime() - 24 * 60 * 60 * 1000)
  const [realtimeResult, historyResult, alarmResult, ruleResult, eventResult, commandResult] = await Promise.allSettled([
    deviceMonitoringApi.realtime(selectedDeviceId.value),
    deviceMonitoringApi.history(selectedDeviceId.value, { startAt: localDateTime(startAt), endAt: localDateTime(endAt), page: 1, size: 100 }),
    deviceMonitoringApi.alarms({ siteId: selectedSiteId.value, deviceId: selectedDeviceId.value, page: 1, size: 50 }),
    deviceMonitoringApi.rules({ siteId: selectedSiteId.value }),
    deviceMonitoringApi.connectionEvents(selectedDeviceId.value, { page: 1, size: 50 }),
    deviceMonitoringApi.commands({ siteId: selectedSiteId.value, deviceId: selectedDeviceId.value, page: 1, size: 50 }),
  ])
  realtime.value = realtimeResult.status === 'fulfilled' ? realtimeResult.value : null
  historyRows.value = historyResult.status === 'fulfilled' ? historyResult.value.records : []
  historyTotal.value = historyResult.status === 'fulfilled' ? historyResult.value.total : 0
  alarms.value = alarmResult.status === 'fulfilled' ? alarmResult.value.records : []
  alarmTotal.value = alarmResult.status === 'fulfilled' ? alarmResult.value.total : 0
  rules.value = ruleResult.status === 'fulfilled' ? ruleResult.value : []
  connectionEvents.value = eventResult.status === 'fulfilled' ? eventResult.value.records : []
  commands.value = commandResult.status === 'fulfilled' ? commandResult.value.records : []
  subscribe({ deviceIds: [selectedDeviceId.value], siteIds: [selectedSiteId.value] })
  detailLoading.value = false
}

async function refreshRealtime() {
  if (!selectedDeviceId.value) return
  try { realtime.value = await deviceMonitoringApi.realtime(selectedDeviceId.value) } catch { /* request layer reports the error */ }
}

async function loadSimulatorStatus() {
  if (props.typeCode !== 'TOWER_CRANE') return
  try {
    simulatorStatus.value = await deviceSimulatorApi.status()
  } catch {
    simulatorStatus.value = null
  }
}

async function toggleSimulator() {
  if (!simulatorStatus.value?.available || simulatorLoading.value) return
  simulatorLoading.value = true
  try {
    if (simulatorRunning.value) {
      simulatorStatus.value = await deviceSimulatorApi.stop()
      ElMessage.success('塔吊数据模拟器已停止')
    } else {
      simulatorStatus.value = await deviceSimulatorApi.start({
        deviceCode: selectedDevice.value?.deviceCode || 'DEV-TC-001',
        telemetryMs: simulatorStatus.value.telemetryMs || 1000,
      })
      ElMessage.success('塔吊数据模拟器已启动')
    }
    await loadDetail()
  } finally {
    simulatorLoading.value = false
  }
}

async function pollUpdates() {
  await refreshRealtime()
  if (props.typeCode === 'TOWER_CRANE') await loadSimulatorStatus()
}

async function reloadAlarms() {
  if (!selectedSiteId.value || !selectedDeviceId.value) return
  const result = await deviceMonitoringApi.alarms({ siteId: selectedSiteId.value, deviceId: selectedDeviceId.value, page: 1, size: 50 })
  alarms.value = result.records; alarmTotal.value = result.total
}

async function reloadCommands() {
  if (!selectedDeviceId.value) return
  const result = await deviceMonitoringApi.commands({ deviceId: selectedDeviceId.value, page: 1, size: 50 })
  commands.value = result.records
}

function handleSocketEvent(event: MonitoringEvent) {
  if (event.deviceId !== selectedDeviceId.value) return
  if (event.type === 'TELEMETRY' && realtime.value) {
    const payload = (event.data.payload || {}) as Record<string, unknown>
    const timestamp = String(event.data.deviceTimestamp || event.occurredAt)
    const row: TelemetryHistory = {
      id: -Date.now(), deviceId: realtime.value.deviceId, siteId: realtime.value.siteId,
      deviceCode: realtime.value.deviceCode, deviceTypeCode: props.typeCode,
      messageId: String(event.data.messageId || `push-${Date.now()}`),
      sequenceNo: Number(event.data.sequenceNo || 0), deviceTimestamp: timestamp,
      receivedAt: event.occurredAt, quality: 'VALID', source: 'TCP', payload,
    }
    realtime.value = { ...realtime.value, lastDataAt: event.occurredAt, onlineStatus: 'ONLINE', latestTelemetry: row }
    historyRows.value = [row, ...historyRows.value].slice(0, 100)
  } else if (event.type === 'DEVICE_ONLINE' || event.type === 'DEVICE_OFFLINE') {
    if (realtime.value) realtime.value = { ...realtime.value, onlineStatus: event.type === 'DEVICE_ONLINE' ? 'ONLINE' : 'OFFLINE' }
    const device = devices.value.find((item) => item.id === event.deviceId)
    if (device) device.onlineStatus = event.type === 'DEVICE_ONLINE' ? 'ONLINE' : 'OFFLINE'
  } else if (event.type.startsWith('ALARM_')) {
    void reloadAlarms()
  } else if (event.type.startsWith('COMMAND_')) {
    void reloadCommands()
  }
}

function selectDevice(id: number) {
  selectedDeviceId.value = id
  void loadDetail()
}

function openAlarm(id: number) {
  selectedAlarmId.value = id
  alarmDrawerOpen.value = true
}

function choosePreset(preset: CommandPreset) {
  selectedPreset.value = preset
  commandForm.commandType = preset.type
  commandForm.parameters = JSON.stringify(preset.parameters, null, 2)
}

function openCommandDialog() {
  choosePreset(config.value.commands[0]!)
  commandDialogOpen.value = true
}

async function issueCommand() {
  if (!selectedDeviceId.value) return
  let parameters: Record<string, unknown>
  try {
    const value = JSON.parse(commandForm.parameters || '{}') as unknown
    if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error()
    parameters = value as Record<string, unknown>
  } catch {
    ElMessage.warning('指令参数必须是有效的 JSON 对象。')
    return
  }
  if (selectedPreset.value.dangerous) {
    await ElMessageBox.confirm(`确认向“${selectedDevice.value?.deviceName}”下发${selectedPreset.value.label}指令？`, '危险操作确认', { type: 'warning', confirmButtonText: '确认下发', cancelButtonText: '取消' })
  }
  commandLoading.value = true
  try {
    await deviceMonitoringApi.issueCommand(selectedDeviceId.value, { commandType: commandForm.commandType, parameters, timeoutSeconds: commandForm.timeoutSeconds })
    commandDialogOpen.value = false
    ElMessage.success('控制指令已下发，正在等待设备回执。')
    await reloadCommands()
  } finally { commandLoading.value = false }
}

async function retryCommand(command: DeviceCommand) {
  await deviceMonitoringApi.retryCommand(command.id)
  ElMessage.success('指令已重新下发。')
  await reloadCommands()
}

onMounted(() => {
  void initialize()
  pollTimer = window.setInterval(() => { void pollUpdates() }, 30000)
})
onBeforeUnmount(() => { if (pollTimer) window.clearInterval(pollTimer) })
</script>

<template>
  <div class="page device-monitor-page">
    <PageHeader :title="config.title" :description="config.description">
      <div class="page-actions">
        <span class="push-state" :class="{ connected: socketConnected }"><span></span>{{ socketConnected ? '实时推送已连接' : '轮询更新中' }}</span>
        <template v-if="typeCode === 'TOWER_CRANE'">
          <span class="simulator-state" :class="simulatorStatus?.state.toLowerCase()" :title="simulatorStatus?.message">
            <RadioTower :size="14" />{{ simulatorStateText }}
          </span>
          <el-button
            v-if="simulatorStatus?.available"
            v-permission="'resource:device:update'"
            :type="simulatorRunning ? 'danger' : 'primary'"
            plain
            :loading="simulatorLoading"
            :disabled="simulatorStatus.state === 'ERROR'"
            @click="toggleSimulator"
          >
            <Square v-if="simulatorRunning" :size="15" />
            <Play v-else :size="15" />
            {{ simulatorRunning ? '停止模拟器' : '启动模拟器' }}
          </el-button>
        </template>
        <el-button :loading="detailLoading" @click="loadDetail"><RefreshCw :size="16" />刷新</el-button>
        <el-button v-permission="'resource:device:update'" type="primary" :disabled="!selectedDeviceId || realtime?.onlineStatus !== 'ONLINE'" @click="openCommandDialog"><Send :size="16" />下发指令</el-button>
      </div>
    </PageHeader>

    <section class="context-bar card">
      <div class="context-selectors">
        <label>施工场地<el-select v-model="selectedSiteId" filterable @change="loadDevices"><el-option v-for="site in sites" :key="site.id" :label="site.name" :value="site.id" /></el-select></label>
        <label>监测设备<el-select v-model="selectedDeviceId" filterable @change="selectDevice"><el-option v-for="device in devices" :key="device.id" :label="`${device.deviceName} · ${device.deviceCode}`" :value="device.id" /></el-select></label>
      </div>
      <div v-if="selectedDevice" class="device-meta">
        <span>{{ selectedDevice.siteName }}</span><span>{{ selectedDevice.installLocation || '安装位置未登记' }}</span><StatusTag :status="realtime?.onlineStatus || selectedDevice.onlineStatus" />
      </div>
    </section>

    <section class="summary-grid">
      <article v-for="item in summaryCards" :key="item.label" class="summary-card card">
        <div :style="{ color: item.color, backgroundColor: `${item.color}12` }"><component :is="item.icon" :size="20" /></div>
        <span>{{ item.label }}</span><strong>{{ item.value }}</strong>
      </article>
    </section>

    <section v-if="devices.length" v-loading="detailLoading" class="monitor-grid">
      <aside class="device-list card">
        <header><div><strong>{{ config.shortName }}设备</strong><span>共 {{ devices.length }} 台</span></div><ServerCog :size="19" /></header>
        <div class="device-list-scroll">
          <button v-for="device in devices" :key="device.id" :class="{ active: device.id === selectedDeviceId }" @click="selectDevice(device.id)">
            <span class="device-icon" :style="{ color: config.accent, backgroundColor: `${config.accent}12` }"><component :is="config.icon" :size="20" /></span>
            <span class="device-copy"><b>{{ device.deviceName }}</b><small>{{ device.deviceCode }}</small></span>
            <span class="online-dot" :class="{ online: device.onlineStatus === 'ONLINE' }"></span>
          </button>
        </div>
      </aside>

      <TowerCraneLiveViewer
        v-if="typeCode === 'TOWER_CRANE'"
        :device-name="realtime?.deviceName || selectedDevice?.deviceName"
        :device-code="realtime?.deviceCode || selectedDevice?.deviceCode"
        :online-status="realtime?.onlineStatus || selectedDevice?.onlineStatus"
        :last-data-at="realtime?.lastDataAt || latest?.receivedAt"
        :latest="latest"
        :definitions="definitions"
      />
      <DeviceSchematic
        v-else
        :config="config"
        :device-name="realtime?.deviceName || selectedDevice?.deviceName"
        :device-code="realtime?.deviceCode || selectedDevice?.deviceCode"
        :online-status="realtime?.onlineStatus || selectedDevice?.onlineStatus"
        :risk="overallRisk"
        :last-data-at="realtime?.lastDataAt || latest?.receivedAt"
        :telemetry="latest?.payload"
      />

      <aside class="parameter-panel card">
        <header><div><strong>关键运行参数</strong><span>{{ dateTime(latest?.receivedAt) }}</span></div><StatusTag :status="overallRisk === 'NORMAL' ? 'NORMAL' : overallRisk" /></header>
        <div v-if="latest" class="metric-list">
          <button v-for="metric in metricCards" :key="metric.code" :class="[`level-${metric.level.toLowerCase()}`, { active: selectedMetric === metric.code }]" @click="selectedMetric = metric.code">
            <span><b>{{ metric.name }}</b><small>{{ metric.code }}</small></span>
            <strong>{{ metric.displayValue }}<i>{{ metric.unit }}</i></strong>
          </button>
        </div>
        <EmptyState v-else title="暂无实时参数" description="设备上线并完成首次遥测后显示运行参数。" />
      </aside>
    </section>

    <section v-else-if="!loading" class="card no-device"><EmptyState :title="`当前场地暂无${config.shortName}设备`" description="请先在设备信息中登记对应类型设备。" /></section>

    <section v-if="devices.length" class="analysis-grid">
      <ChartCard :title="`${config.metrics.find(item => item.code === selectedMetric)?.name || selectedMetric} · 最近24小时趋势`" :option="trendOption" />
      <article class="card operation-card">
        <header><strong>运行摘要</strong><ShieldCheck :size="19" /></header>
        <dl>
          <div><dt>连接地址</dt><dd>{{ realtime?.connectionIp || '--' }}</dd></div>
          <div><dt>本次上线</dt><dd>{{ dateTime(realtime?.connectedAt) }}</dd></div>
          <div><dt>最近心跳</dt><dd>{{ dateTime(realtime?.lastHeartbeatAt) }}</dd></div>
          <div><dt>协议数据源</dt><dd>{{ latest?.source || '--' }} / {{ latest?.quality || '--' }}</dd></div>
          <div><dt>遥测序列号</dt><dd>{{ latest?.sequenceNo ?? '--' }}</dd></div>
        </dl>
      </article>
    </section>

    <TowerCranePredictionPanel
      v-if="typeCode === 'TOWER_CRANE' && devices.length"
      :device-code="selectedDevice?.deviceCode"
      :telemetry-ready="Boolean(latest)"
    />

    <section v-if="devices.length" class="records card">
      <el-tabs v-model="activeTab">
        <el-tab-pane name="history"><template #label><span class="tab-label"><History :size="15" />历史数据</span></template>
          <el-table v-if="historyRows.length" :data="historyRows" max-height="360" stripe>
            <el-table-column prop="deviceTimestamp" label="设备时间" min-width="168"><template #default="scope">{{ dateTime(scope.row.deviceTimestamp) }}</template></el-table-column>
            <el-table-column prop="sequenceNo" label="序列号" width="88" />
            <el-table-column v-for="metric in config.metrics.slice(0, 5)" :key="metric.code" :label="`${metric.name}${metric.unit ? `(${metric.unit})` : ''}`" min-width="118"><template #default="scope">{{ displayMetricValue(scope.row.payload[metric.code], definitions.find(item => item.code === metric.code)?.scale) }}</template></el-table-column>
            <el-table-column label="质量" width="86"><template #default="scope"><StatusTag :status="scope.row.quality" /></template></el-table-column>
          </el-table><EmptyState v-else title="暂无历史遥测数据" />
          <div class="records-total">最近24小时共 {{ historyTotal }} 条遥测记录</div>
        </el-tab-pane>

        <el-tab-pane name="alarms"><template #label><span class="tab-label"><AlertTriangle :size="15" />设备报警 <em v-if="alarmTotal">{{ alarmTotal }}</em></span></template>
          <el-table v-if="alarms.length" :data="alarms" max-height="360" stripe @row-click="(row: DeviceAlarm) => openAlarm(row.id)">
            <el-table-column prop="id" label="编号" width="78" /><el-table-column label="监测指标" min-width="145"><template #default="scope">{{ alarmMetricName(scope.row.metricCode) }}</template></el-table-column>
            <el-table-column label="等级" width="92"><template #default="scope"><StatusTag :status="scope.row.level" /></template></el-table-column>
            <el-table-column prop="peakValue" label="峰值" width="100" /><el-table-column prop="mergeCount" label="合并次数" width="92" />
            <el-table-column label="状态" width="100"><template #default="scope"><StatusTag :status="scope.row.status" /></template></el-table-column>
            <el-table-column label="最近触发" min-width="168"><template #default="scope">{{ dateTime(scope.row.lastTriggeredAt) }}</template></el-table-column>
            <el-table-column label="操作" width="86"><template #default="scope"><el-button link type="primary" @click.stop="openAlarm(scope.row.id)">详情<ArrowUpRight :size="14" /></el-button></template></el-table-column>
          </el-table><EmptyState v-else title="当前设备暂无报警记录" />
        </el-tab-pane>

        <el-tab-pane name="connections"><template #label><span class="tab-label"><Clock3 :size="15" />上下线记录</span></template>
          <el-table v-if="connectionEvents.length" :data="connectionEvents" max-height="360" stripe>
            <el-table-column label="事件" width="120"><template #default="scope"><span class="event-type" :class="scope.row.eventType.toLowerCase()">{{ connectionText(scope.row.eventType) }}</span></template></el-table-column>
            <el-table-column prop="connectionIp" label="连接地址" min-width="130" /><el-table-column prop="protocolVersion" label="协议版本" width="94" />
            <el-table-column prop="sessionId" label="会话编号" min-width="190" show-overflow-tooltip /><el-table-column prop="reason" label="原因" min-width="180" show-overflow-tooltip />
            <el-table-column label="发生时间" min-width="168"><template #default="scope">{{ dateTime(scope.row.occurredAt) }}</template></el-table-column>
          </el-table><EmptyState v-else title="暂无设备上下线记录" />
        </el-tab-pane>

        <el-tab-pane name="commands"><template #label><span class="tab-label"><Send :size="15" />控制指令</span></template>
          <el-table v-if="commands.length" :data="commands" max-height="360" stripe>
            <el-table-column prop="commandId" label="指令编号" min-width="205" show-overflow-tooltip /><el-table-column prop="commandType" label="指令类型" min-width="142" />
            <el-table-column label="状态" width="105"><template #default="scope"><StatusTag :status="scope.row.status" /></template></el-table-column>
            <el-table-column prop="retryCount" label="重试" width="72" /><el-table-column prop="responseMessage" label="设备响应" min-width="190" show-overflow-tooltip />
            <el-table-column label="下发时间" min-width="168"><template #default="scope">{{ dateTime(scope.row.requestedAt) }}</template></el-table-column>
            <el-table-column label="操作" width="82"><template #default="scope"><el-button v-if="scope.row.status === 'FAILED' || scope.row.status === 'TIMEOUT'" v-permission="'resource:device:update'" link type="primary" @click="retryCommand(scope.row)">重试</el-button></template></el-table-column>
          </el-table><EmptyState v-else title="暂无控制指令记录" />
        </el-tab-pane>
      </el-tabs>
    </section>

    <DeviceAlarmDrawer v-model:open="alarmDrawerOpen" :alarm-id="selectedAlarmId" @changed="reloadAlarms" />

    <el-dialog v-model="commandDialogOpen" title="下发设备控制指令" width="620px">
      <div class="command-target"><component :is="config.icon" :size="22" /><div><b>{{ selectedDevice?.deviceName }}</b><span>{{ selectedDevice?.deviceCode }} · {{ selectedDevice?.siteName }}</span></div><StatusTag :status="realtime?.onlineStatus || 'OFFLINE'" /></div>
      <el-form label-position="top">
        <el-form-item label="控制指令"><div class="command-presets"><button v-for="preset in config.commands" :key="preset.type" type="button" :class="{ active: selectedPreset.type === preset.type, dangerous: preset.dangerous }" @click="choosePreset(preset)"><b>{{ preset.label }}</b><span>{{ preset.description }}</span></button></div></el-form-item>
        <el-form-item label="指令参数（JSON）"><el-input v-model="commandForm.parameters" type="textarea" :rows="5" spellcheck="false" /></el-form-item>
        <el-form-item label="回执超时"><el-input-number v-model="commandForm.timeoutSeconds" :min="1" :max="300" /><span class="field-unit">秒</span></el-form-item>
      </el-form>
      <template #footer><el-button @click="commandDialogOpen = false">取消</el-button><el-button type="primary" :loading="commandLoading" @click="issueCommand"><Send :size="16" />确认下发</el-button></template>
    </el-dialog>
  </div>
</template>

<style scoped>
.page-actions,.context-selectors,.device-meta,.push-state,.simulator-state,.tab-label { display: flex; align-items: center; }
.page-actions { gap: 9px; }.push-state { gap: 6px; margin-right: 2px; color: var(--color-text-secondary); font-size: 12px; }.push-state > span { width: 7px; height: 7px; border-radius: 50%; background: var(--color-offline); }.push-state.connected > span { background: var(--color-success); }.push-state.connected { color: #15803d; }
.simulator-state { min-height: 28px; gap: 5px; padding: 4px 8px; border: 1px solid var(--color-border); border-radius: 5px; background: #fff; color: var(--color-text-secondary); font-size: 12px; white-space: nowrap; }.simulator-state.running { border-color: #bbf7d0; background: #f0fdf4; color: #15803d; }.simulator-state.error { border-color: #fecaca; background: #fef2f2; color: #dc2626; }.simulator-state.unavailable { color: var(--color-text-muted); }
.context-bar { min-height: 68px; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px; }
.context-selectors { gap: 16px; }.context-selectors label { display: flex; align-items: center; gap: 8px; color: var(--color-text-secondary); font-size: 13px; }.context-selectors .el-select { width: 230px; }
.device-meta { gap: 14px; color: var(--color-text-secondary); font-size: 12px; }.device-meta > span + span { padding-left: 14px; border-left: 1px solid var(--color-border); }
.summary-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }.summary-card { min-height: 78px; display: grid; grid-template-columns: 40px 1fr auto; align-items: center; gap: 11px; padding: 14px; }.summary-card > div { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 8px; }.summary-card span { color: var(--color-text-secondary); font-size: 13px; }.summary-card strong { font-size: 24px; }
.monitor-grid { display: grid; grid-template-columns: 250px minmax(340px, 1fr) 340px; gap: 14px; align-items: stretch; }.device-list,.parameter-panel { min-width: 0; overflow: hidden; }.device-list header,.parameter-panel header,.operation-card header { min-height: 62px; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; border-bottom: 1px solid var(--color-border); }.device-list header span,.parameter-panel header span { display: block; margin-top: 4px; color: var(--color-text-secondary); font-size: 12px; }
.device-list-scroll { max-height: 395px; padding: 8px; overflow: auto; }.device-list button { position: relative; width: 100%; min-height: 62px; display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid transparent; border-radius: 7px; background: transparent; color: inherit; cursor: pointer; text-align: left; }.device-list button:hover { background: #f7faff; }.device-list button.active { border-color: #b9d5ff; background: #edf5ff; }.device-icon { width: 38px; height: 38px; flex: 0 0 auto; display: grid; place-items: center; border-radius: 7px; }.device-copy { flex: 1; min-width: 0; }.device-copy b,.device-copy small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.device-copy b { font-size: 13px; }.device-copy small { margin-top: 4px; color: var(--color-text-secondary); font-size: 11px; }.online-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--color-offline); }.online-dot.online { background: var(--color-success); }
.metric-list { max-height: 395px; padding: 8px; overflow: auto; }.metric-list button { width: 100%; min-height: 55px; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 10px; border: 1px solid transparent; border-bottom-color: #edf1f6; background: transparent; color: inherit; cursor: pointer; text-align: left; }.metric-list button:hover,.metric-list button.active { background: #f7faff; }.metric-list button.active { border-left-color: var(--color-primary); }.metric-list button > span b,.metric-list button > span small { display: block; }.metric-list button > span b { font-size: 13px; }.metric-list button > span small { margin-top: 3px; color: var(--color-text-muted); font-size: 10px; }.metric-list button > strong { font-size: 19px; white-space: nowrap; }.metric-list button i { margin-left: 4px; color: var(--color-text-secondary); font-size: 11px; font-style: normal; font-weight: 400; }.metric-list .level-warning > strong,.metric-list .level-serious > strong { color: var(--color-warning); }.metric-list .level-critical > strong { color: var(--color-danger); }
.no-device { min-height: 320px; }.analysis-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(280px, .8fr); gap: 14px; }.operation-card { padding-bottom: 10px; }.operation-card header { border-bottom: 0; }.operation-card dl { margin: 0; padding: 0 16px; }.operation-card dl > div { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 42px; border-top: 1px solid #edf1f6; }.operation-card dt { color: var(--color-text-secondary); font-size: 12px; }.operation-card dd { margin: 0; font-size: 12px; font-weight: 600; text-align: right; }
.records { min-width: 0; padding: 0 16px 14px; overflow: hidden; }.tab-label { gap: 6px; }.tab-label em { min-width: 20px; height: 20px; display: inline-grid; place-items: center; margin-left: 2px; border-radius: 10px; background: #fee2e2; color: #dc2626; font-size: 11px; font-style: normal; }.records-total { padding: 12px 4px 0; color: var(--color-text-muted); font-size: 12px; }.event-type { color: var(--color-text-secondary); }.event-type.connect,.event-type.reconnect { color: var(--color-success); }.event-type.disconnect,.event-type.heartbeat_timeout { color: var(--color-warning); }
.command-target { display: flex; align-items: center; gap: 11px; margin-bottom: 18px; padding: 13px; border: 1px solid var(--color-border); border-radius: 8px; background: #f8fafc; }.command-target > div { flex: 1; }.command-target b,.command-target span { display: block; }.command-target span { margin-top: 3px; color: var(--color-text-secondary); font-size: 12px; }.command-presets { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }.command-presets button { min-height: 74px; padding: 10px; border: 1px solid var(--color-border); border-radius: 7px; background: #fff; color: inherit; cursor: pointer; text-align: left; }.command-presets button.active { border-color: var(--color-primary); background: #edf5ff; }.command-presets button.dangerous.active { border-color: var(--color-danger); background: #fef2f2; }.command-presets b,.command-presets span { display: block; }.command-presets span { margin-top: 5px; color: var(--color-text-secondary); font-size: 11px; line-height: 1.4; }.field-unit { margin-left: 8px; color: var(--color-text-secondary); font-size: 13px; }
@media (max-width: 1280px) { .monitor-grid { grid-template-columns: 220px minmax(320px, 1fr) 300px; } .context-selectors .el-select { width: 190px; } }
@media (max-width: 1050px) { .context-bar { flex-wrap: wrap; }.device-meta { display: none; }.monitor-grid { grid-template-columns: 220px minmax(380px, 1fr); overflow-x: auto; }.parameter-panel { grid-column: 1 / -1; }.metric-list { display: grid; grid-template-columns: repeat(3, 1fr); max-height: none; }.analysis-grid { grid-template-columns: 1fr; } }
@media (max-width: 760px) { .page-actions { flex-wrap: wrap; justify-content: flex-end; }.context-bar,.context-selectors { align-items: stretch; flex-direction: column; }.context-selectors label { justify-content: space-between; }.context-selectors .el-select { width: min(68vw, 280px); }.device-meta { display: none; }.summary-grid { grid-template-columns: repeat(2, 1fr); }.monitor-grid { grid-template-columns: minmax(0, 1fr); overflow: visible; }.parameter-panel { grid-column: auto; }.device-list-scroll { max-height: 180px; }.metric-list { grid-template-columns: repeat(2, 1fr); }.command-presets { grid-template-columns: 1fr; } }
</style>
