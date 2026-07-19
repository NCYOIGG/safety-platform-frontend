<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { environmentApi } from '@/api/environment'
import { useEnvironmentSites } from '@/composables/useEnvironmentSites'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import AlarmDrawer from '@/components/environment/AlarmDrawer.vue'
import EmptyState from '@/components/environment/EmptyState.vue'
import type { AlarmLevel, AlarmStatus, EnvironmentAlarm } from '@/types/environment'

const siteId = ref(1)
const level = ref<AlarmLevel | ''>('')
const status = ref<AlarmStatus | ''>('')
const range = ref<[string, string] | []>([])
const alarms = ref<EnvironmentAlarm[]>([])
const selected = ref<EnvironmentAlarm | null>(null)
const drawerOpen = ref(false)
const loading = ref(false)
const error = ref(false)
const { sites, loadingSites, siteError, loadSites } = useEnvironmentSites()

const filtered = computed(() => alarms.value.filter(alarm => (
  (!level.value || alarm.level === level.value)
  && (!status.value || alarm.status === status.value)
  && (!range.value.length || (alarm.lastTriggeredAt >= range.value[0]! && alarm.lastTriggeredAt <= range.value[1]!))
)))

const counts = computed(() => ({
  all: alarms.value.length,
  open: alarms.value.filter(item => item.status === 'OPEN').length,
  serious: alarms.value.filter(item => item.level === 'SERIOUS' || item.level === 'CRITICAL').length,
  recovered: alarms.value.filter(item => item.status === 'RECOVERED').length,
}))

async function load() {
  loading.value = true
  error.value = false
  try {
    alarms.value = await environmentApi.alarms(siteId.value)
  } catch {
    alarms.value = []
    error.value = true
  } finally {
    loading.value = false
  }
}

function show(alarm: EnvironmentAlarm) {
  selected.value = alarm
  drawerOpen.value = true
}

function reset() {
  level.value = ''
  status.value = ''
  range.value = []
  load()
}

async function initialize() {
  siteId.value = await loadSites(siteId.value)
  if (!siteError.value) await load()
}

onMounted(initialize)
</script>

<template>
  <div class="page environment-alert">
    <PageHeader title="环境预警" description="闭环处置施工现场扬尘、噪声等环境超标报警。">
      <el-button type="primary" :loading="loading" @click="load">刷新报警</el-button>
    </PageHeader>

    <section class="alarm-summary">
      <article class="card"><span>报警总数</span><strong>{{ counts.all }}</strong></article>
      <article class="card warning"><span>待确认</span><strong>{{ counts.open }}</strong></article>
      <article class="card danger"><span>严重 / 紧急</span><strong>{{ counts.serious }}</strong></article>
      <article class="card success"><span>已恢复待关闭</span><strong>{{ counts.recovered }}</strong></article>
    </section>

    <section class="card search-card">
      <el-form inline>
        <el-form-item label="施工场地">
          <el-select v-model="siteId" :loading="loadingSites" filterable placeholder="请选择施工场地">
            <el-option v-for="site in sites" :key="site.id" :label="site.name" :value="site.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="报警等级">
          <el-select v-model="level" clearable placeholder="全部等级">
            <el-option label="预警" value="WARNING" /><el-option label="严重" value="SERIOUS" /><el-option label="紧急" value="CRITICAL" />
          </el-select>
        </el-form-item>
        <el-form-item label="报警状态">
          <el-select v-model="status" clearable placeholder="全部状态">
            <el-option label="处理中" value="OPEN" /><el-option label="已恢复" value="RECOVERED" /><el-option label="已关闭" value="CLOSED" />
          </el-select>
        </el-form-item>
        <el-form-item label="触发时间">
          <el-date-picker v-model="range" type="datetimerange" value-format="YYYY-MM-DDTHH:mm:ss" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="loading" :disabled="!!siteError" @click="load">查询</el-button>
          <el-button @click="reset">重置</el-button>
        </el-form-item>
      </el-form>
      <el-alert v-if="siteError" class="site-error" type="warning" :closable="false" :title="siteError" />
    </section>

    <section class="card table-card">
      <div class="table-actions"><strong>环境报警列表</strong><span class="muted">当前筛选 {{ filtered.length }} 条</span></div>
      <el-table v-if="filtered.length" :data="filtered" stripe @row-click="show">
        <el-table-column prop="id" label="报警编号" width="90" />
        <el-table-column prop="metricCode" label="超标指标" />
        <el-table-column label="等级"><template #default="scope"><StatusTag :status="scope.row.level" /></template></el-table-column>
        <el-table-column prop="peakValue" label="峰值" />
        <el-table-column prop="mergeCount" label="连续超标" />
        <el-table-column label="状态"><template #default="scope"><StatusTag :status="scope.row.status" /></template></el-table-column>
        <el-table-column prop="lastTriggeredAt" label="最近触发" min-width="170" />
        <el-table-column label="操作" width="80"><template #default="scope"><el-button link type="primary" @click.stop="show(scope.row)">详情</el-button></template></el-table-column>
      </el-table>
      <EmptyState v-else-if="!loading" :error="error" :title="error ? '环境报警加载失败' : '暂无匹配的环境报警'" />
    </section>
    <AlarmDrawer v-model:open="drawerOpen" :alarm="selected" @changed="load" />
  </div>
</template>

<style scoped>
.alarm-summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }
.alarm-summary article { padding: 18px 20px; }
.alarm-summary span { display: block; color: var(--color-text-secondary); font-size: 14px; }
.alarm-summary strong { display: block; font-size: 30px; margin-top: 8px; color: var(--color-primary); }
.alarm-summary .warning strong { color: var(--color-warning); }
.alarm-summary .danger strong { color: var(--color-danger); }
.alarm-summary .success strong { color: var(--color-success); }
.el-select { width: 190px; }
.site-error { margin-top: 4px; }
@media (max-width: 800px) { .alarm-summary { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 480px) { .alarm-summary { grid-template-columns: 1fr; } }
</style>
