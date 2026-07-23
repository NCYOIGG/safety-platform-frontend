<script setup lang="ts">
import { computed } from 'vue'
import type { EChartsCoreOption } from 'echarts'
import ChartCard from '@/components/ChartCard/ChartCard.vue'
import EmptyState from '@/components/environment/EmptyState.vue'
import type { EnvironmentDashboard, EnvironmentMetricCode, EnvironmentQualityLevel } from '@/types/environment'

const props = defineProps<{ dashboard: EnvironmentDashboard | null; loading?: boolean; error?: boolean }>()

const metricMeta: Record<EnvironmentMetricCode, { label: string; unit: string }> = {
  PM25: { label: 'PM2.5', unit: 'μg/m³' }, PM10: { label: 'PM10', unit: 'μg/m³' },
  NOISE: { label: '施工噪声', unit: 'dB' }, TEMPERATURE: { label: '温度', unit: '°C' }, HUMIDITY: { label: '湿度', unit: '%' },
}
const qualityMeta: Record<EnvironmentQualityLevel, { label: string; color: string }> = {
  EXCELLENT: { label: '优', color: '#22c55e' }, GOOD: { label: '良', color: '#84cc16' }, LIGHT_POLLUTION: { label: '轻度污染', color: '#facc15' },
  MODERATE_POLLUTION: { label: '中度污染', color: '#f97316' }, HEAVY_POLLUTION: { label: '重度污染', color: '#ef4444' }, SEVERE_POLLUTION: { label: '严重污染', color: '#9333ea' },
}
const qualityLevels = Object.keys(qualityMeta) as EnvironmentQualityLevel[]
const metricOverview = computed(() => props.dashboard?.metrics || [])
const qualityDistribution = computed(() => qualityLevels.map(qualityLevel => ({ qualityLevel, sampleCount: props.dashboard?.qualityDistribution.find(item => item.qualityLevel === qualityLevel)?.sampleCount || 0 })))
const hasDashboardData = computed(() => Boolean(metricOverview.value.length || props.dashboard?.dailyQuality.length || props.dashboard?.qualityDistribution.length))
const distributionOption = computed<EChartsCoreOption>(() => ({
  tooltip: { trigger: 'item', valueFormatter: (value: unknown) => `${value} 次` },
  legend: { type: 'scroll', bottom: 0, icon: 'circle', textStyle: { color: '#64748b' } },
  series: [{ type: 'pie', radius: ['50%', '72%'], center: ['50%', '45%'], avoidLabelOverlap: true, label: { show: false }, data: qualityDistribution.value.map(item => ({ name: qualityMeta[item.qualityLevel].label, value: item.sampleCount, itemStyle: { color: qualityMeta[item.qualityLevel].color } })) }],
}))
const dailyOption = computed<EChartsCoreOption>(() => ({
  tooltip: { trigger: 'axis', formatter: (items: unknown) => { const item = (items as Array<{ axisValue: string; data: number }>)[0]; return item ? `${item.axisValue}<br/>平均 PM2.5：${item.data} μg/m³` : '' } },
  grid: { left: 42, right: 20, top: 30, bottom: 42 },
  xAxis: { type: 'category', data: props.dashboard?.dailyQuality.map(item => item.date.slice(5)) || [], axisLabel: { color: '#64748b' }, axisLine: { lineStyle: { color: '#e5eaf2' } } },
  yAxis: { type: 'value', name: 'μg/m³', nameTextStyle: { color: '#94a3b8' }, axisLabel: { color: '#64748b' }, splitLine: { lineStyle: { color: '#eef2f7' } } },
  series: [{ type: 'bar', barMaxWidth: 34, data: props.dashboard?.dailyQuality.map(item => ({ value: item.averagePm25, itemStyle: { color: qualityMeta[item.qualityLevel].color } })) || [] }],
}))
function formatValue(value: number) { return Number.isInteger(value) ? value : value.toFixed(1) }
</script>

<template>
  <section class="quality-dashboard">
    <div class="dashboard-heading"><div><h2>环境质量综合看板</h2><p>汇总当前筛选范围内的环境指标与空气质量变化</p></div><span v-if="dashboard?.startAt || dashboard?.endAt" class="dashboard-range">{{ dashboard.startAt || '最早' }} 至 {{ dashboard.endAt || '当前' }}</span></div>
    <el-skeleton v-if="loading" :rows="8" animated />
    <EmptyState v-else-if="!hasDashboardData" :error="error" :title="error ? '环境看板加载失败' : '暂无环境看板数据'" description="当前筛选范围内没有可用于分析的环境质量数据。" />
    <template v-else>
      <section class="overview-grid">
        <article v-for="metric in metricOverview" :key="metric.metricCode" class="overview-card card">
          <div class="overview-title"><span>{{ metricMeta[metric.metricCode].label }}</span><small>{{ metricMeta[metric.metricCode].unit }}</small></div>
          <strong>{{ formatValue(metric.currentValue) }}</strong>
          <dl><div><dt>均值</dt><dd>{{ formatValue(metric.averageValue) }}</dd></div><div><dt>最小</dt><dd>{{ formatValue(metric.minimumValue) }}</dd></div><div><dt>最大</dt><dd>{{ formatValue(metric.maximumValue) }}</dd></div></dl>
        </article>
      </section>
      <section class="dashboard-charts">
        <ChartCard v-if="qualityDistribution.some(item => item.sampleCount > 0)" title="空气质量等级分布" :option="distributionOption" />
        <EmptyState v-else title="暂无空气质量等级分布数据" description="当前筛选范围内没有空气质量等级样本。" />
        <ChartCard v-if="dashboard?.dailyQuality.length" title="近 7 日空气质量" :option="dailyOption" />
        <EmptyState v-else title="暂无近 7 日空气质量数据" description="当前筛选范围内没有可展示的日度空气质量数据。" />
      </section>
    </template>
  </section>
</template>

<style scoped>
.quality-dashboard { margin-top: 16px; }.dashboard-heading { display: flex; justify-content: space-between; align-items: end; gap: 16px; margin: 0 2px 12px; }.dashboard-heading h2 { margin: 0; font-size: 18px; }.dashboard-heading p { margin: 5px 0 0; color: var(--color-text-secondary); font-size: 13px; }.dashboard-range { color: #64748b; font-size: 12px; }.overview-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 14px; }.overview-card { padding: 16px; }.overview-title { display: flex; justify-content: space-between; color: var(--color-text-secondary); font-size: 14px; }.overview-title small { color: #94a3b8; }.overview-card > strong { display: block; margin: 10px 0 14px; color: var(--color-primary); font-size: 28px; }.overview-card dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px; margin: 0; }.overview-card dt { color: #94a3b8; font-size: 11px; }.overview-card dd { margin: 3px 0 0; color: #475569; font-size: 13px; }.dashboard-charts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-top: 16px; }.dashboard-charts > :deep(.empty-state) { min-height: 320px; } @media (max-width: 1200px) { .overview-grid { grid-template-columns: repeat(3, 1fr); } } @media (max-width: 720px) { .dashboard-heading { align-items: flex-start; flex-direction: column; }.overview-grid, .dashboard-charts { grid-template-columns: 1fr; } }
</style>
