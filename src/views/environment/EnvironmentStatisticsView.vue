<script setup lang="ts">
import axios from 'axios'
import { computed, onMounted, ref } from 'vue'
import type { EChartsCoreOption } from 'echarts'
import { ElMessage } from 'element-plus'
import { environmentApi } from '@/api/environment'
import { useEnvironmentSites } from '@/composables/useEnvironmentSites'
import ChartCard from '@/components/ChartCard/ChartCard.vue'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import EmptyState from '@/components/environment/EmptyState.vue'
import type { EnvironmentDailyReport, EnvironmentMetricCode, EnvironmentStatistic, TrendGranularity } from '@/types/environment'

const siteId = ref(1)
const type = ref<TrendGranularity>('HOUR')
const metric = ref<EnvironmentMetricCode>('PM25')
const range = ref<[string, string] | []>([])
const statistics = ref<EnvironmentStatistic[]>([])
const reports = ref<EnvironmentDailyReport[]>([])
const loading = ref(false)
const reportLoading = ref(false)
const statisticsError = ref(false)
const reportsError = ref(false)
const reportDetail = ref<EnvironmentDailyReport | null>(null)
const { sites, loadingSites, siteError, loadSites } = useEnvironmentSites()
const metricLabels: Record<EnvironmentMetricCode, string> = { PM25: 'PM2.5', PM10: 'PM10', NOISE: '施工噪声', TEMPERATURE: '温度', HUMIDITY: '湿度' }
const filtered = computed(() => statistics.value.filter(item => item.metricCode === metric.value))
const summary = computed(() => {
  const rows = filtered.value
  if (!rows.length) return null
  return { max: Math.max(...rows.map(item => item.maxValue)), min: Math.min(...rows.map(item => item.minValue)), avg: rows.reduce((sum, item) => sum + item.averageValue, 0) / rows.length, samples: rows.reduce((sum, item) => sum + item.sampleCount, 0) }
})
const chartOption = computed<EChartsCoreOption>(() => ({
  color: ['#1677ff', '#13c2c2', '#f59e0b'], tooltip: { trigger: 'axis' }, legend: { data: ['平均值', '最大值', '最小值'], top: 8 }, grid: { left: 45, right: 25, top: 62, bottom: 58 },
  xAxis: { type: 'category', data: filtered.value.map(item => item.time.replace('T', ' ').slice(5, 16)), axisLabel: { color: '#64748b' } },
  yAxis: { type: 'value', splitLine: { lineStyle: { color: '#eef2f7' } }, axisLabel: { color: '#64748b' } },
  series: [{ name: '平均值', type: 'line', smooth: true, data: filtered.value.map(item => item.averageValue), areaStyle: { color: 'rgba(22,119,255,.1)' } }, { name: '最大值', type: 'line', smooth: true, data: filtered.value.map(item => item.maxValue) }, { name: '最小值', type: 'line', smooth: true, data: filtered.value.map(item => item.minValue) }],
}))
function query() { const [startAt, endAt] = range.value; return { siteId: siteId.value, type: type.value, startAt, endAt } }
function localReportDate() { const date = new Date(); const pad = (value: number) => String(value).padStart(2, '0'); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` }
function selectedReportDate() { return range.value[1]?.slice(0, 10) || localReportDate() }
async function loadStatistics() {
  loading.value = true
  statisticsError.value = false
  try {
    if (type.value === 'DAY') {
      try {
        await environmentApi.generateDailyStatistics(siteId.value, selectedReportDate())
        ElMessage.success('已回填当日日统计并刷新数据')
      } catch (generateError) {
        if (!(axios.isAxiosError(generateError) && generateError.response?.status === 403)) {
          ElMessage.error('日统计回填失败，请检查资源服务后重试。')
          throw generateError
        }
      }
    }
    statistics.value = await environmentApi.statistics(query())
  } catch {
    statistics.value = []
    statisticsError.value = true
  } finally {
    loading.value = false
  }
}
async function loadReports() { reportLoading.value = true; reportsError.value = false; try { reports.value = await environmentApi.dailyReports(siteId.value) } catch { reports.value = []; reportsError.value = true } finally { reportLoading.value = false } }
async function loadAll() { if (type.value === 'DAY') { await loadStatistics(); await loadReports() } else await Promise.all([loadStatistics(), loadReports()]) }
async function initialize() { siteId.value = await loadSites(siteId.value); if (!siteError.value) await loadAll() }
onMounted(initialize)
</script>
<template><div class="page environment-statistics"><PageHeader title="环境统计与日报" description="汇总施工现场环境指标，形成日常环境质量分析记录。"><el-button type="primary" :loading="loading || reportLoading" @click="loadAll">刷新数据</el-button></PageHeader><section class="card search-card"><el-form inline><el-form-item label="施工场地"><el-select v-model="siteId" :loading="loadingSites" filterable placeholder="请选择施工场地"><el-option v-for="site in sites" :key="site.id" :label="site.name" :value="site.id" /></el-select></el-form-item><el-form-item label="统计粒度"><el-radio-group v-model="type"><el-radio-button value="HOUR">小时</el-radio-button><el-radio-button value="DAY">日</el-radio-button></el-radio-group></el-form-item><el-form-item label="统计时间"><el-date-picker v-model="range" type="datetimerange" value-format="YYYY-MM-DDTHH:mm:ss" /></el-form-item><el-form-item><el-button type="primary" :loading="loading" @click="loadAll">查询统计</el-button></el-form-item></el-form><el-alert v-if="siteError" :title="siteError" type="warning" :closable="false" show-icon /></section><section v-if="summary" class="summary-grid"><article class="card"><span>最大值</span><strong>{{ summary.max.toFixed(1) }}</strong></article><article class="card"><span>最小值</span><strong>{{ summary.min.toFixed(1) }}</strong></article><article class="card"><span>平均值</span><strong>{{ summary.avg.toFixed(1) }}</strong></article><article class="card"><span>样本数</span><strong>{{ summary.samples }}</strong></article></section><section class="chart-block"><ChartCard :title="`${metricLabels[metric]} ${type === 'HOUR' ? '小时' : '日'}统计趋势`" :option="chartOption" /><section class="card metric-picker"><strong>统计指标</strong><el-radio-group v-model="metric"><el-radio-button v-for="(label, code) in metricLabels" :key="code" :value="code">{{ label }}</el-radio-button></el-radio-group></section></section><section v-if="!loading && !statistics.length" class="card"><EmptyState :error="statisticsError" :title="statisticsError ? '环境统计加载失败' : '暂无环境统计数据'" /></section><section class="card table-card"><div class="table-actions"><strong>环境日报</strong><span class="muted">环境日报由后端周期任务按施工场地生成；当日尚未到生成时间或当前场地没有环境测量数据时，日报列表会为空。</span></div><el-table v-if="reports.length" :data="reports" stripe><el-table-column prop="reportDate" label="报告日期" /><el-table-column prop="summary" label="日报摘要" min-width="300" show-overflow-tooltip /><el-table-column prop="createdAt" label="生成时间" min-width="170" /><el-table-column label="操作" width="80"><template #default="scope"><el-button type="primary" link @click="reportDetail = scope.row">详情</el-button></template></el-table-column></el-table><EmptyState v-else-if="!reportLoading" :error="reportsError" :title="reportsError ? '环境日报加载失败' : '暂无环境日报'" description="环境日报由后端周期任务按施工场地生成；当日尚未到生成时间或当前场地没有环境测量数据时，日报列表会为空。" /></section><el-dialog v-model="reportDetail" title="施工现场环境日报详情" width="720px"><el-descriptions v-if="reportDetail" :column="1" border><el-descriptions-item v-for="(value, key) in reportDetail" :key="String(key)" :label="String(key)">{{ typeof value === 'object' ? JSON.stringify(value) : value }}</el-descriptions-item></el-descriptions></el-dialog></div></template>
<style scoped>.el-select{width:210px}.summary-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.summary-grid article{padding:18px 20px}.summary-grid span{display:block;color:var(--color-text-secondary);font-size:14px}.summary-grid strong{display:block;margin-top:8px;font-size:29px;color:var(--color-primary)}.chart-block{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:16px}.metric-picker{padding:20px}.metric-picker strong{display:block;margin-bottom:16px;font-size:16px}.metric-picker .el-radio-group{display:flex;flex-direction:column;align-items:stretch;gap:8px}@media(max-width:1000px){.chart-block{grid-template-columns:1fr}.metric-picker .el-radio-group{flex-direction:row;flex-wrap:wrap}.summary-grid{grid-template-columns:repeat(2,1fr)}}@media(max-width:520px){.summary-grid{grid-template-columns:1fr}}</style>
