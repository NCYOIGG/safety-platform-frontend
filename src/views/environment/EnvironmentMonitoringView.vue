<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import type { EChartsCoreOption } from 'echarts'
import { Cloud, Gauge, ShieldAlert, Thermometer, Volume2, Waves } from 'lucide-vue-next'
import { ElMessage } from 'element-plus'
import { environmentApi } from '@/api/environment'
import ChartCard from '@/components/ChartCard/ChartCard.vue'
import DataCard from '@/components/DataCard/DataCard.vue'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import EmptyState from '@/components/environment/EmptyState.vue'
import EnvironmentQualityDashboard from '@/components/environment/EnvironmentQualityDashboard.vue'
import SearchForm from '@/components/environment/SearchForm.vue'
import SprinklerSummary from '@/components/environment/SprinklerSummary.vue'
import WeatherCard from '@/components/environment/WeatherCard.vue'
import type { EnvironmentDashboard, EnvironmentHardwareMaterial, EnvironmentMeasurement, EnvironmentMetricCode, EnvironmentTrend, EnvironmentWeather, RealtimeEnvironment, SprinklerDevice } from '@/types/environment'

const query = ref<{ siteId: number; range: [string, string] | [] }>({ siteId: 1, range: [] })
const selectedMetric = ref<EnvironmentMetricCode>('PM25')
const realtime = ref<RealtimeEnvironment | null>(null)
const trend = ref<EnvironmentTrend | null>(null)
const dashboard = ref<EnvironmentDashboard | null>(null)
const weather = ref<EnvironmentWeather>()
const sprinklers = ref<SprinklerDevice[]>([])
const measurements = ref<EnvironmentMeasurement[]>([])
const materials = ref<EnvironmentHardwareMaterial[]>([])
const loading = ref(false)
const trendLoading = ref(false)
const simulating = ref(false)
const error = ref('')
const dashboardError = ref(false)
const weatherError = ref(false)
const sprinklerError = ref(false)
const materialVisible = ref(false)

const metricOptions: { value: EnvironmentMetricCode; label: string; unit: string }[] = [
  { value: 'PM25', label: 'PM2.5', unit: 'μg/m³' }, { value: 'PM10', label: 'PM10', unit: 'μg/m³' },
  { value: 'NOISE', label: '施工噪声', unit: 'dB' }, { value: 'TEMPERATURE', label: '温度', unit: '°C' }, { value: 'HUMIDITY', label: '湿度', unit: '%' },
]
const current = computed(() => realtime.value?.measurement)
const metricCards = computed(() => [
  { label: 'PM2.5', value: current.value?.pm25 ?? 0, icon: Gauge, color: '#1677ff', unit: 'μg/m³' },
  { label: 'PM10', value: current.value?.pm10 ?? 0, icon: Waves, color: '#13c2c2', unit: 'μg/m³' },
  { label: '施工噪声', value: current.value?.noise ?? 0, icon: Volume2, color: '#f59e0b', unit: 'dB' },
  { label: '现场温度', value: current.value?.temperature ?? 0, icon: Thermometer, color: '#ef4444', unit: '°C' },
  { label: '现场湿度', value: current.value?.humidity ?? 0, icon: Cloud, color: '#13c2c2', unit: '%' },
])
const selectedMetricLabel = computed(() => metricOptions.find(item => item.value === selectedMetric.value)?.label || selectedMetric.value)
const trendOption = computed<EChartsCoreOption>(() => ({
  color: ['#1677ff'], tooltip: { trigger: 'axis' }, grid: { left: 42, right: 22, top: 30, bottom: 35 },
  xAxis: { type: 'category', boundaryGap: false, data: trend.value?.points.map(item => item.time.replace('T', ' ').slice(5, 16)) || [], axisLabel: { color: '#64748b' }, axisLine: { lineStyle: { color: '#e5eaf2' } } },
  yAxis: { type: 'value', axisLabel: { color: '#64748b' }, splitLine: { lineStyle: { color: '#eef2f7' } } },
  series: [{ type: 'line', smooth: true, symbol: 'none', data: trend.value?.points.map(item => item.value) || [], areaStyle: { color: 'rgba(22,119,255,.12)' }, lineStyle: { width: 2.5 } }],
}))
const deviceComparison = computed(() => {
  const byDevice = new Map<number, EnvironmentMeasurement[]>()
  measurements.value.forEach(row => byDevice.set(row.deviceId, [...(byDevice.get(row.deviceId) || []), row]))
  return Array.from(byDevice.entries()).map(([deviceId, rows]) => ({ deviceId, samples: rows.length, latestAt: rows[rows.length - 1]?.collectedAt || '--', pm25: rows.reduce((sum, row) => sum + row.pm25, 0) / rows.length, noise: rows.reduce((sum, row) => sum + row.noise, 0) / rows.length }))
})
const exceedCount = computed(() => measurements.value.filter(item => item.pm25 > 75 || item.pm10 > 150 || item.noise > 85).length)

function params() { const [startAt, endAt] = query.value.range; return { siteId: query.value.siteId, startAt, endAt } }
async function loadTrend() { trendLoading.value = true; try { trend.value = await environmentApi.trends({ ...params(), metricCode: selectedMetric.value, granularity: 'HOUR' }) } catch { trend.value = null } finally { trendLoading.value = false } }
async function loadPage() {
  loading.value = true; error.value = ''; dashboardError.value = false; weatherError.value = false; sprinklerError.value = false
  const result = await Promise.allSettled([
    environmentApi.realtime(query.value.siteId), environmentApi.measurements(params()), environmentApi.dashboard(params()),
    environmentApi.weather(query.value.siteId), environmentApi.sprinklers(query.value.siteId), environmentApi.hardwareMaterials(),
  ])
  if (result[0].status === 'fulfilled') realtime.value = result[0].value; else { realtime.value = null; error.value = '实时监测接口不可用' }
  if (result[1].status === 'fulfilled') measurements.value = result[1].value; else { measurements.value = []; error.value ||= '历史监测接口不可用' }
  if (result[2].status === 'fulfilled') dashboard.value = result[2].value; else { dashboard.value = null; dashboardError.value = true }
  if (result[3].status === 'fulfilled') weather.value = result[3].value; else { weather.value = undefined; weatherError.value = true }
  if (result[4].status === 'fulfilled') sprinklers.value = result[4].value; else { sprinklers.value = []; sprinklerError.value = true }
  if (result[5].status === 'fulfilled') materials.value = result[5].value; else materials.value = []
  await loadTrend(); loading.value = false
}
async function simulate() { simulating.value = true; try { const result = await environmentApi.simulate(query.value.siteId); ElMessage.success(`已请求模拟采集，生成 ${result.generatedCount} 条施工现场环境数据。`); await loadPage() } finally { simulating.value = false } }
watch(selectedMetric, loadTrend)
onMounted(loadPage)
</script>

<template>
  <div class="page environment-monitoring">
    <PageHeader title="环境监测" description="掌握施工现场扬尘、噪声与气象要素的实时变化。"><el-button :loading="simulating" type="primary" @click="simulate"><ShieldAlert :size="16" /> 触发一次模拟采集</el-button></PageHeader>
    <section class="card search-card"><SearchForm v-model="query" :loading="loading" @search="loadPage" @reset="loadPage" /></section>
    <el-alert v-if="error" type="error" :closable="false" show-icon title="部分环境数据未能加载" :description="`${error}。请检查资源服务后重试。`" />
    <template v-if="current">
      <section class="metric-grid"><DataCard v-for="metric in metricCards" :key="metric.label" :label="metric.label" :value="metric.value" :icon="metric.icon" :color="metric.color" :hint="`${metric.unit} · ${current.collectedAt}`" /></section>
      <section class="monitor-grid"><section class="trend-zone"><ChartCard class="trend-card" :title="`最近 24 小时 ${selectedMetricLabel} 趋势`" :option="trendOption" /><section class="card metric-select"><el-segmented v-model="selectedMetric" :options="metricOptions.map(item => ({ label: item.label, value: item.value }))" /><el-skeleton v-if="trendLoading" :rows="3" animated /></section></section><section class="side-stack"><WeatherCard :weather="weather" :loading="loading" :error="weatherError" /><SprinklerSummary :devices="sprinklers" :loading="loading" :error="sprinklerError" /></section></section>
    </template>
    <section v-else-if="!loading" class="card"><EmptyState :error="Boolean(error)" title="实时环境数据不可用" description="当前场地没有可展示的实时环境测量数据。"><el-button type="primary" plain @click="loadPage">重新加载</el-button></EmptyState></section>
    <EnvironmentQualityDashboard :dashboard="dashboard" :loading="loading" :error="dashboardError" />
    <section class="card table-card"><div class="table-actions"><div><strong>历史监测数据</strong><span class="muted">共 {{ measurements.length }} 条，超标 {{ exceedCount }} 次</span></div><el-button plain @click="materialVisible = true">查看硬件采集素材</el-button></div><el-table v-if="measurements.length" :data="measurements" stripe max-height="340"><el-table-column prop="collectedAt" label="采集时间" min-width="170" /><el-table-column prop="deviceId" label="监测设备" min-width="105"><template #default="scope">设备 {{ scope.row.deviceId }}</template></el-table-column><el-table-column prop="pm25" label="PM2.5" /><el-table-column prop="pm10" label="PM10" /><el-table-column prop="noise" label="噪声(dB)" /><el-table-column prop="temperature" label="温度(°C)" /><el-table-column prop="humidity" label="湿度(%)" /></el-table><EmptyState v-else-if="!loading" title="暂无历史监测数据" description="请调整查询时间或确认现场设备已开始上报数据。" /></section>
    <section class="card table-card"><div class="table-actions"><strong>监测点设备对比</strong><span class="muted">按历史采样数据聚合</span></div><el-table v-if="deviceComparison.length" :data="deviceComparison"><el-table-column prop="deviceId" label="监测设备" /><el-table-column prop="samples" label="样本数" /><el-table-column label="PM2.5 平均值"><template #default="scope">{{ scope.row.pm25.toFixed(1) }}</template></el-table-column><el-table-column label="噪声平均值"><template #default="scope">{{ scope.row.noise.toFixed(1) }}</template></el-table-column><el-table-column prop="latestAt" label="最近采集时间" /></el-table><EmptyState v-else-if="!loading" title="暂无可对比的监测点数据" /></section>
    <el-dialog v-model="materialVisible" title="环境硬件采集素材" width="720px"><el-table :data="materials" max-height="440"><el-table-column prop="sequence" label="序号" width="70" /><el-table-column prop="scene" label="施工场景" min-width="150" /><el-table-column prop="pm25" label="PM2.5" /><el-table-column prop="pm10" label="PM10" /><el-table-column prop="noise" label="噪声" /><el-table-column prop="temperature" label="温度" /><el-table-column prop="humidity" label="湿度" /></el-table><EmptyState v-if="!materials.length" title="暂无硬件采集素材" /></el-dialog>
  </div>
</template>

<style scoped>
.metric-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 16px; }.monitor-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 16px; align-items: start; }.trend-zone { grid-column: span 7; min-width: 0; }.metric-select { padding: 13px 16px; margin-top: -1px; border-top: 0; border-radius: 0 0 var(--radius) var(--radius); }.side-stack { grid-column: span 5; display: grid; gap: 16px; align-content: start; }.table-actions strong { font-size: 16px; }.table-actions .muted { margin-left: 9px; font-size: 13px; }.el-button :deep(svg) { margin-right: 4px; vertical-align: -3px; } @media (max-width: 1200px) { .metric-grid { grid-template-columns: repeat(3, 1fr); }.trend-zone, .side-stack { grid-column: span 12; }.side-stack { grid-template-columns: 1fr 1fr; } } @media (max-width: 720px) { .metric-grid { grid-template-columns: 1fr; }.monitor-grid { display: block; }.side-stack { grid-template-columns: 1fr; margin-top: 16px; }.table-actions { height: auto; min-height: 58px; gap: 10px; align-items: flex-start; flex-direction: column; padding: 12px 0; }.table-actions .muted { display: block; margin: 4px 0 0; } }
</style>
