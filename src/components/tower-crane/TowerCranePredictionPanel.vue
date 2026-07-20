<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { EChartsCoreOption } from 'echarts'
import { ElMessage } from 'element-plus'
import { BrainCircuit, Clock3, Play, RefreshCw, TriangleAlert } from 'lucide-vue-next'
import { towerCranePredictionApi } from '@/api/towerCranePrediction'
import ChartCard from '@/components/ChartCard/ChartCard.vue'
import EmptyState from '@/components/environment/EmptyState.vue'
import type {
  TowerCranePrediction,
  TowerCranePredictionHistory,
  TowerCranePredictionTrend,
  TowerCraneRiskLevel,
} from '@/types/towerCranePrediction'
import {
  factorDirection,
  featureName,
  probabilityPercent,
  riskPresentation,
} from '@/utils/towerCranePrediction'

const props = defineProps<{
  deviceCode?: string
  telemetryReady?: boolean
}>()

const history = ref<TowerCranePredictionHistory[]>([])
const historyTotal = ref(0)
const trend = ref<TowerCranePredictionTrend | null>(null)
const latestReceipt = ref<TowerCranePrediction | null>(null)
const loading = ref(false)
const predicting = ref(false)
let loadVersion = 0

const latestPrediction = computed(() =>
  latestReceipt.value
  || history.value.find((item) => item.status === 'SUCCESS' && item.prediction)?.prediction
  || null,
)

const currentRisk = computed(() => riskPresentation(latestPrediction.value?.riskLevel))
const probabilityItems = computed(() => {
  const values = latestPrediction.value?.probabilities
  return (['SAFE', 'WARNING', 'DANGER'] as TowerCraneRiskLevel[]).map((level) => ({
    level,
    ...riskPresentation(level),
    value: values?.[level] ?? 0,
    percent: probabilityPercent(values?.[level]),
  }))
})

const trendOption = computed<EChartsCoreOption>(() => ({
  color: ['#16a34a', '#d97706', '#dc2626'],
  tooltip: {
    trigger: 'axis',
    backgroundColor: '#fff',
    borderColor: '#dbe3ee',
    textStyle: { color: '#1e293b' },
    valueFormatter: (value: unknown) => `${(Number(value) * 100).toFixed(1)}%`,
  },
  legend: { top: 0, right: 8, data: ['安全', '预警', '危险'], textStyle: { color: '#64748b' } },
  grid: { left: 50, right: 24, top: 42, bottom: 38 },
  xAxis: {
    type: 'category',
    boundaryGap: false,
    data: trend.value?.points.map((point) => dateTime(point.bucketStart).slice(5, 16)) || [],
    axisLine: { lineStyle: { color: '#dbe3ee' } },
    axisLabel: { color: '#64748b' },
  },
  yAxis: {
    type: 'value',
    min: 0,
    max: 1,
    axisLabel: { color: '#64748b', formatter: (value: number) => `${Math.round(value * 100)}%` },
    splitLine: { lineStyle: { color: '#edf1f6' } },
  },
  series: [
    { name: '安全', type: 'line', smooth: true, showSymbol: (trend.value?.points.length || 0) < 2, symbolSize: 7, data: trend.value?.points.map((point) => point.averageSafeProbability) || [] },
    { name: '预警', type: 'line', smooth: true, showSymbol: (trend.value?.points.length || 0) < 2, symbolSize: 7, data: trend.value?.points.map((point) => point.averageWarningProbability) || [] },
    { name: '危险', type: 'line', smooth: true, showSymbol: (trend.value?.points.length || 0) < 2, symbolSize: 7, data: trend.value?.points.map((point) => point.averageDangerProbability) || [], lineStyle: { width: 2.5 } },
  ],
}))

function dateTime(value?: string) {
  return value ? value.replace('T', ' ').slice(0, 19) : '--'
}

function percent(value?: number) {
  return `${probabilityPercent(value).toFixed(1)}%`
}

function requestRange() {
  const endTime = new Date()
  const startTime = new Date(endTime.getTime() - 24 * 60 * 60 * 1000)
  return { startTime: startTime.toISOString(), endTime: endTime.toISOString() }
}

async function loadPredictionData() {
  const version = ++loadVersion
  if (!props.deviceCode) {
    history.value = []
    historyTotal.value = 0
    trend.value = null
    loading.value = false
    return
  }
  loading.value = true
  const range = requestRange()
  const [historyResult, trendResult] = await Promise.allSettled([
    towerCranePredictionApi.history(props.deviceCode, { ...range, page: 1, size: 20 }),
    towerCranePredictionApi.trends(props.deviceCode, { ...range, bucket: 'HOUR' }),
  ])
  if (version !== loadVersion) return
  history.value = historyResult.status === 'fulfilled' ? historyResult.value.records : []
  historyTotal.value = historyResult.status === 'fulfilled' ? historyResult.value.total : 0
  trend.value = trendResult.status === 'fulfilled' ? trendResult.value : null
  loading.value = false
}

async function predict() {
  if (!props.deviceCode) return
  predicting.value = true
  try {
    const requestId = `web-${crypto.randomUUID()}`
    const receipt = await towerCranePredictionApi.predictFromTelemetry(props.deviceCode, requestId)
    latestReceipt.value = receipt.prediction
    ElMessage.success(receipt.reused ? '已返回相同请求的预测结果' : '风险预测已完成')
    await loadPredictionData()
  } finally {
    predicting.value = false
  }
}

watch(() => props.deviceCode, () => {
  latestReceipt.value = null
  void loadPredictionData()
}, { immediate: true })
</script>

<template>
  <section class="prediction-section" aria-label="塔吊风险预测">
    <article class="prediction-overview card" v-loading="loading">
      <header class="prediction-header">
        <div class="prediction-title">
          <span class="title-icon"><BrainCircuit :size="20" /></span>
          <div><h2>AI 风险预测</h2><p>基于最近 10 分钟遥测窗口预测未来 30 秒风险</p></div>
        </div>
        <div class="prediction-actions">
          <el-button :loading="loading" :disabled="!deviceCode" @click="loadPredictionData"><RefreshCw :size="16" />刷新</el-button>
          <el-button type="primary" :loading="predicting" :disabled="!deviceCode || !telemetryReady" @click="predict"><Play :size="16" />立即预测</el-button>
        </div>
      </header>

      <div v-if="latestPrediction" class="prediction-body">
        <div class="risk-verdict" :style="{ '--risk-color': currentRisk.color }">
          <span>当前预测</span>
          <strong>{{ currentRisk.label }}</strong>
          <small>{{ dateTime(latestPrediction.predictedAt) }}</small>
        </div>

        <div class="probability-area">
          <div class="probability-strip" aria-label="风险概率分布">
            <span v-for="item in probabilityItems" :key="item.level" :style="{ width: `${item.percent}%`, backgroundColor: item.color }" :title="`${item.label} ${percent(item.value)}`"></span>
          </div>
          <div class="probability-grid">
            <div v-for="item in probabilityItems" :key="item.level">
              <span><i :style="{ backgroundColor: item.color }"></i>{{ item.label }}</span>
              <strong>{{ percent(item.value) }}</strong>
            </div>
          </div>
        </div>

        <dl class="prediction-meta">
          <div><dt>模型版本</dt><dd>{{ latestPrediction.modelVersion }}</dd></div>
          <div><dt>策略版本</dt><dd>{{ latestPrediction.policyVersion }}</dd></div>
          <div><dt>窗口范围</dt><dd>{{ dateTime(latestPrediction.windowStart) }} 至 {{ dateTime(latestPrediction.windowEnd) }}</dd></div>
          <div><dt>采样信息</dt><dd>{{ latestPrediction.sampleCount }} 条 / {{ latestPrediction.samplingIntervalSeconds }} 秒</dd></div>
        </dl>

        <div class="risk-factors">
          <h3><TriangleAlert :size="16" />主要风险因素</h3>
          <div v-if="latestPrediction.riskFactors.length" class="factor-list">
            <span v-for="factor in latestPrediction.riskFactors" :key="`${factor.feature}-${factor.direction}`">
              <b>{{ featureName(factor.feature) }}</b>
              <em>{{ factorDirection(factor.direction) }}</em>
              <strong>{{ factor.deviationScore.toFixed(2) }}</strong>
            </span>
          </div>
          <p v-else>当前预测未识别到显著偏离因素。</p>
        </div>
      </div>

      <EmptyState v-else title="暂无风险预测结果" description="设备积累至少 20 条有效采样后，可从最新遥测发起预测。" />
    </article>

    <ChartCard v-if="trend?.points.length" title="最近 24 小时风险概率趋势" :option="trendOption" />
    <article v-else class="prediction-trend-empty card">
      <EmptyState title="暂无风险趋势" description="完成预测后将按小时汇总三类风险概率。" />
    </article>

    <article class="prediction-history card">
      <header>
        <div><Clock3 :size="18" /><strong>预测历史</strong></div>
        <span>最近 24 小时共 {{ historyTotal }} 条</span>
      </header>
      <el-table v-if="history.length" :data="history" max-height="360" stripe>
        <el-table-column label="预测时间" min-width="168"><template #default="scope">{{ dateTime(scope.row.prediction?.predictedAt || scope.row.createdAt) }}</template></el-table-column>
        <el-table-column label="风险等级" width="100"><template #default="scope"><span v-if="scope.row.prediction" class="risk-chip" :style="{ color: riskPresentation(scope.row.prediction.riskLevel).color, borderColor: `${riskPresentation(scope.row.prediction.riskLevel).color}55`, backgroundColor: `${riskPresentation(scope.row.prediction.riskLevel).color}0d` }">{{ riskPresentation(scope.row.prediction.riskLevel).label }}</span><el-tag v-else type="danger" size="small">失败</el-tag></template></el-table-column>
        <el-table-column label="安全概率" width="105"><template #default="scope">{{ percent(scope.row.prediction?.probabilities.SAFE) }}</template></el-table-column>
        <el-table-column label="预警概率" width="105"><template #default="scope">{{ percent(scope.row.prediction?.probabilities.WARNING) }}</template></el-table-column>
        <el-table-column label="危险概率" width="105"><template #default="scope"><strong class="danger-probability">{{ percent(scope.row.prediction?.probabilities.DANGER) }}</strong></template></el-table-column>
        <el-table-column label="模型版本" min-width="210" show-overflow-tooltip><template #default="scope">{{ scope.row.prediction?.modelVersion || scope.row.errorCode || '--' }}</template></el-table-column>
        <el-table-column label="请求编号" min-width="190" prop="requestId" show-overflow-tooltip />
      </el-table>
      <EmptyState v-else title="暂无预测历史" />
    </article>
  </section>
</template>

<style scoped>
.prediction-section { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(360px, .85fr); gap: 14px; }
.prediction-overview { min-width: 0; overflow: hidden; }
.prediction-header { min-height: 72px; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 16px; border-bottom: 1px solid var(--color-border); }
.prediction-title,.prediction-actions,.prediction-history header > div,.risk-factors h3 { display: flex; align-items: center; }
.prediction-title { gap: 11px; }.title-icon { width: 38px; height: 38px; display: grid; place-items: center; color: var(--color-primary); background: #edf5ff; border-radius: 7px; }
.prediction-title h2 { margin: 0; font-size: 16px; }.prediction-title p { margin: 4px 0 0; color: var(--color-text-secondary); font-size: 12px; }.prediction-actions { gap: 8px; }
.prediction-body { display: grid; grid-template-columns: 150px minmax(260px, 1fr); gap: 0; }
.risk-verdict { display: flex; min-height: 150px; flex-direction: column; align-items: center; justify-content: center; gap: 7px; border-right: 1px solid var(--color-border); border-bottom: 1px solid var(--color-border); box-shadow: inset 4px 0 0 var(--risk-color); }
.risk-verdict span,.risk-verdict small { color: var(--color-text-secondary); font-size: 12px; }.risk-verdict strong { color: var(--risk-color); font-size: 30px; font-weight: 700; }
.probability-area { display: flex; min-width: 0; flex-direction: column; justify-content: center; gap: 17px; padding: 22px; border-bottom: 1px solid var(--color-border); }
.probability-strip { width: 100%; height: 12px; display: flex; overflow: hidden; background: #edf1f6; border-radius: 3px; }.probability-strip span { min-width: 0; transition: width .25s ease; }
.probability-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }.probability-grid div { display: grid; gap: 5px; }.probability-grid span { display: flex; align-items: center; gap: 6px; color: var(--color-text-secondary); font-size: 12px; }.probability-grid i { width: 7px; height: 7px; border-radius: 50%; }.probability-grid strong { font-size: 20px; font-variant-numeric: tabular-nums; }
.prediction-meta { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(2, 1fr); margin: 0; padding: 8px 16px; }.prediction-meta div { min-width: 0; display: grid; grid-template-columns: 82px minmax(0, 1fr); gap: 10px; padding: 10px 0; border-bottom: 1px solid #edf1f6; }.prediction-meta div:nth-last-child(-n+2) { border-bottom: 0; }.prediction-meta dt { color: var(--color-text-secondary); font-size: 12px; }.prediction-meta dd { margin: 0; overflow-wrap: anywhere; color: var(--color-text-primary); font-size: 12px; font-weight: 600; line-height: 1.45; }
.risk-factors { grid-column: 1 / -1; padding: 2px 16px 16px; }.risk-factors h3 { gap: 6px; margin: 8px 0 10px; font-size: 13px; }.risk-factors h3 svg { color: var(--color-warning); }.factor-list { display: flex; flex-wrap: wrap; gap: 7px; }.factor-list span { display: flex; align-items: center; gap: 7px; min-height: 30px; padding: 5px 9px; border: 1px solid var(--color-border); border-radius: 5px; background: #f8fafc; font-size: 11px; }.factor-list em { color: var(--color-warning); font-style: normal; }.factor-list strong { font-variant-numeric: tabular-nums; }.risk-factors p { margin: 0; color: var(--color-text-secondary); font-size: 12px; }
.prediction-trend-empty { min-height: 332px; }.prediction-history { grid-column: 1 / -1; min-width: 0; padding: 0 16px 14px; overflow: hidden; }.prediction-history header { min-height: 58px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid var(--color-border); }.prediction-history header > div { gap: 7px; }.prediction-history header > span { color: var(--color-text-secondary); font-size: 12px; }
.risk-chip { display: inline-flex; min-height: 24px; align-items: center; padding: 2px 8px; border: 1px solid; border-radius: 4px; font-size: 12px; font-weight: 600; }.danger-probability { color: var(--color-danger); font-variant-numeric: tabular-nums; }
@media (max-width: 1100px) { .prediction-section { grid-template-columns: 1fr; }.prediction-history { grid-column: auto; } }
@media (max-width: 760px) { .prediction-header { align-items: flex-start; flex-direction: column; }.prediction-actions { width: 100%; }.prediction-actions .el-button { flex: 1; }.prediction-body { grid-template-columns: 1fr; }.risk-verdict { min-height: 112px; border-right: 0; }.prediction-meta { grid-template-columns: 1fr; }.prediction-meta div:nth-last-child(2) { border-bottom: 1px solid #edf1f6; }.probability-area { padding: 18px 14px; }.probability-grid { gap: 6px; }.probability-grid strong { font-size: 17px; } }
</style>
