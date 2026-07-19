<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, Settings2, SlidersHorizontal } from 'lucide-vue-next'
import { deviceApi, type Device } from '@/api/resource/device'
import { deviceTypeApi } from '@/api/resource/deviceType'
import { siteApi } from '@/api/resource/site'
import { deviceMonitoringApi } from '@/api/deviceMonitoring'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import EmptyState from '@/components/environment/EmptyState.vue'
import { DEVICE_MONITOR_CONFIGS, metricPresentation } from '@/config/deviceMonitoring'
import type { OptionItem } from '@/types/api'
import type { DeviceMonitorType, ThresholdRule, ThresholdRuleRequest } from '@/types/deviceMonitoring'

type ScopeType = 'SITE' | 'TYPE' | 'DEVICE'
interface RuleForm extends ThresholdRuleRequest { id?: number }

const supportedTypes = Object.keys(DEVICE_MONITOR_CONFIGS) as DeviceMonitorType[]
const sites = ref<OptionItem[]>([])
const deviceTypes = ref<OptionItem[]>([])
const devices = ref<Device[]>([])
const rules = ref<ThresholdRule[]>([])
const selectedSiteId = ref<number>()
const filterType = ref<DeviceMonitorType | ''>('')
const loading = ref(false)
const dialogOpen = ref(false)
const saving = ref(false)
const scopeType = ref<ScopeType>('TYPE')
const form = reactive<RuleForm>({ siteId: 0, deviceTypeCode: 'TOWER_CRANE', metricCode: 'LOAD_TON', continuousCount: 3, recoveryCount: 3, enabled: true })

const visibleRules = computed(() => rules.value.filter((rule) => !filterType.value || rule.deviceTypeCode === filterType.value))
const metricOptions = computed(() => {
  const types = form.deviceTypeCode ? [form.deviceTypeCode] : supportedTypes
  const seen = new Set<string>()
  return types.flatMap((type) => DEVICE_MONITOR_CONFIGS[type].metrics.map((metric) => ({ ...metric, type }))).filter((metric) => !seen.has(metric.code) && Boolean(seen.add(metric.code)))
})
const scopeDevices = computed(() => devices.value.filter((device) => {
  if (!form.deviceTypeCode) return true
  const type = deviceTypes.value.find((item) => item.id === device.deviceTypeId)
  return type?.code === form.deviceTypeCode
}))

function scopeText(rule: ThresholdRule) {
  if (rule.deviceId) return devices.value.find((item) => item.id === rule.deviceId)?.deviceName || `设备 ${rule.deviceId}`
  if (rule.deviceTypeCode) return `${DEVICE_MONITOR_CONFIGS[rule.deviceTypeCode]?.shortName || rule.deviceTypeCode}类型`
  return '场地全部设备'
}

function metricText(rule: ThresholdRule) {
  if (rule.deviceTypeCode) return metricPresentation(rule.deviceTypeCode, rule.metricCode)?.name || rule.metricCode
  for (const type of supportedTypes) {
    const metric = metricPresentation(type, rule.metricCode)
    if (metric) return metric.name
  }
  return rule.metricCode
}

function rangeText(min?: number, max?: number) {
  if (min != null && max != null) return `< ${min} 或 > ${max}`
  if (min != null) return `< ${min}`
  if (max != null) return `> ${max}`
  return '--'
}

async function initialize() {
  const [siteOptions, typeOptions] = await Promise.all([siteApi.options(), deviceTypeApi.options()])
  sites.value = siteOptions
  deviceTypes.value = typeOptions.filter((item) => supportedTypes.includes(item.code as DeviceMonitorType))
  selectedSiteId.value = siteOptions[0]?.id
  await changeSite()
}

async function changeSite() {
  if (!selectedSiteId.value) return
  loading.value = true
  try {
    const [devicePage, rows] = await Promise.all([
      deviceApi.list({ siteId: selectedSiteId.value, page: 1, size: 100 }),
      deviceMonitoringApi.rules({ siteId: selectedSiteId.value }),
    ])
    devices.value = devicePage.records
    rules.value = rows
  } finally { loading.value = false }
}

function blankForm() {
  const type: DeviceMonitorType = 'TOWER_CRANE'
  return { siteId: selectedSiteId.value || 0, deviceId: undefined, deviceTypeCode: type, metricCode: DEVICE_MONITOR_CONFIGS[type].metrics[0]!.code, warningMin: undefined, warningMax: undefined, seriousMin: undefined, seriousMax: undefined, criticalMin: undefined, criticalMax: undefined, continuousCount: 3, recoveryCount: 3, enabled: true }
}

function openCreate() {
  scopeType.value = 'TYPE'
  Object.assign(form, blankForm(), { id: undefined })
  dialogOpen.value = true
}

function openEdit(rule: ThresholdRule) {
  scopeType.value = rule.deviceId ? 'DEVICE' : rule.deviceTypeCode ? 'TYPE' : 'SITE'
  Object.assign(form, rule)
  dialogOpen.value = true
}

function changeScope() {
  form.deviceId = undefined
  if (scopeType.value === 'SITE') form.deviceTypeCode = undefined
  else if (!form.deviceTypeCode) form.deviceTypeCode = 'TOWER_CRANE'
  form.metricCode = metricOptions.value[0]?.code || ''
}

function changeType() {
  form.deviceId = undefined
  form.metricCode = metricOptions.value[0]?.code || ''
}

function changeDevice(id?: number) {
  const device = devices.value.find((item) => item.id === id)
  const type = deviceTypes.value.find((item) => item.id === device?.deviceTypeId)
  if (type) form.deviceTypeCode = type.code as DeviceMonitorType
  form.metricCode = metricOptions.value[0]?.code || form.metricCode
}

async function save() {
  if (!form.warningMin && form.warningMin !== 0 && !form.warningMax && form.warningMax !== 0) {
    ElMessage.warning('至少填写一个预警下限或上限。')
    return
  }
  if (scopeType.value === 'DEVICE' && !form.deviceId) { ElMessage.warning('请选择具体监测设备。'); return }
  const payload: ThresholdRuleRequest = {
    siteId: form.siteId, deviceId: scopeType.value === 'DEVICE' ? form.deviceId : undefined,
    deviceTypeCode: scopeType.value === 'SITE' ? undefined : form.deviceTypeCode,
    metricCode: form.metricCode, warningMin: form.warningMin, warningMax: form.warningMax,
    seriousMin: form.seriousMin, seriousMax: form.seriousMax, criticalMin: form.criticalMin,
    criticalMax: form.criticalMax, continuousCount: form.continuousCount,
    recoveryCount: form.recoveryCount, enabled: form.enabled,
  }
  saving.value = true
  try {
    form.id ? await deviceMonitoringApi.updateRule(form.id, payload) : await deviceMonitoringApi.createRule(payload)
    dialogOpen.value = false
    ElMessage.success(form.id ? '阈值规则已更新。' : '阈值规则已创建。')
    await changeSite()
  } finally { saving.value = false }
}

async function toggle(rule: ThresholdRule) {
  await deviceMonitoringApi.setRuleEnabled(rule.id, !rule.enabled)
  ElMessage.success(rule.enabled ? '阈值规则已停用。' : '阈值规则已启用。')
  await changeSite()
}

onMounted(() => void initialize())
</script>

<template>
  <div class="page threshold-page">
    <PageHeader title="设备监测配置" description="按场地、设备类型或具体设备配置连续触发与恢复阈值。">
      <el-button v-permission="'resource:device:update'" type="primary" :disabled="!selectedSiteId" @click="openCreate"><Plus :size="16" />新增阈值规则</el-button>
    </PageHeader>

    <section class="card search-card">
      <el-form inline>
        <el-form-item label="施工场地"><el-select v-model="selectedSiteId" filterable style="width: 220px" @change="changeSite"><el-option v-for="site in sites" :key="site.id" :label="site.name" :value="site.id" /></el-select></el-form-item>
        <el-form-item label="设备类型"><el-select v-model="filterType" clearable placeholder="全部类型" style="width: 170px"><el-option v-for="type in supportedTypes" :key="type" :label="DEVICE_MONITOR_CONFIGS[type].shortName" :value="type" /></el-select></el-form-item>
        <el-form-item><el-button type="primary" :loading="loading" @click="changeSite">查询</el-button><el-button @click="filterType = ''">重置</el-button></el-form-item>
      </el-form>
    </section>

    <section class="rule-overview">
      <article class="card"><div><Settings2 :size="20" /></div><span>规则总数</span><strong>{{ rules.length }}</strong></article>
      <article class="card"><div class="success"><SlidersHorizontal :size="20" /></div><span>已启用规则</span><strong>{{ rules.filter(item => item.enabled).length }}</strong></article>
      <article class="card"><div class="warning"><SlidersHorizontal :size="20" /></div><span>设备级规则</span><strong>{{ rules.filter(item => item.deviceId).length }}</strong></article>
    </section>

    <section class="card table-card">
      <div class="table-actions"><b>通用阈值规则</b><span class="muted">优先级：设备级 > 类型级 > 场地级</span></div>
      <el-table v-if="visibleRules.length" v-loading="loading" :data="visibleRules" stripe>
        <el-table-column label="作用范围" min-width="170"><template #default="scope"><div class="scope-cell"><b>{{ scopeText(scope.row) }}</b><span>{{ scope.row.deviceTypeCode || 'ALL_DEVICES' }}</span></div></template></el-table-column>
        <el-table-column label="监测指标" min-width="150"><template #default="scope"><b>{{ metricText(scope.row) }}</b><div class="metric-code">{{ scope.row.metricCode }}</div></template></el-table-column>
        <el-table-column label="预警阈值" min-width="128"><template #default="scope"><span class="warning-text">{{ rangeText(scope.row.warningMin, scope.row.warningMax) }}</span></template></el-table-column>
        <el-table-column label="严重阈值" min-width="128"><template #default="scope">{{ rangeText(scope.row.seriousMin, scope.row.seriousMax) }}</template></el-table-column>
        <el-table-column label="危险阈值" min-width="128"><template #default="scope"><span class="danger-text">{{ rangeText(scope.row.criticalMin, scope.row.criticalMax) }}</span></template></el-table-column>
        <el-table-column label="触发/恢复" width="104"><template #default="scope">{{ scope.row.continuousCount }} / {{ scope.row.recoveryCount }} 次</template></el-table-column>
        <el-table-column label="状态" width="90"><template #default="scope"><el-tag :type="scope.row.enabled ? 'success' : 'info'" effect="light">{{ scope.row.enabled ? '已启用' : '已停用' }}</el-tag></template></el-table-column>
        <el-table-column label="操作" fixed="right" width="140"><template #default="scope"><el-button v-permission="'resource:device:update'" link type="primary" @click="openEdit(scope.row)">编辑</el-button><el-button v-permission="'resource:device:update'" link :type="scope.row.enabled ? 'warning' : 'success'" @click="toggle(scope.row)">{{ scope.row.enabled ? '停用' : '启用' }}</el-button></template></el-table-column>
      </el-table>
      <EmptyState v-else-if="!loading" title="当前场地暂无阈值规则" description="创建规则后，遥测数据将按连续次数自动触发和恢复报警。" />
    </section>

    <el-dialog v-model="dialogOpen" :title="form.id ? '编辑阈值规则' : '新增阈值规则'" width="760px">
      <el-form label-position="top">
        <div class="form-grid">
          <el-form-item label="作用范围" required><el-segmented v-model="scopeType" :options="[{ label: '场地级', value: 'SITE' }, { label: '类型级', value: 'TYPE' }, { label: '设备级', value: 'DEVICE' }]" @change="changeScope" /></el-form-item>
          <el-form-item v-if="scopeType !== 'SITE'" label="设备类型" required><el-select v-model="form.deviceTypeCode" class="full-width" :disabled="scopeType === 'DEVICE' && Boolean(form.deviceId)" @change="changeType"><el-option v-for="type in supportedTypes" :key="type" :label="DEVICE_MONITOR_CONFIGS[type].shortName" :value="type" /></el-select></el-form-item>
          <el-form-item v-if="scopeType === 'DEVICE'" label="监测设备" required class="wide"><el-select v-model="form.deviceId" filterable class="full-width" @change="changeDevice"><el-option v-for="device in scopeDevices" :key="device.id" :label="`${device.deviceName} · ${device.deviceCode}`" :value="device.id" /></el-select></el-form-item>
          <el-form-item label="监测指标" required :class="{ wide: scopeType === 'SITE' }"><el-select v-model="form.metricCode" filterable class="full-width"><el-option v-for="metric in metricOptions" :key="metric.code" :label="`${metric.name} · ${metric.code}`" :value="metric.code" /></el-select></el-form-item>
        </div>
        <div class="threshold-section"><h4>阈值范围</h4><div class="threshold-grid"><span></span><b>下限</b><b>上限</b><label>预警</label><el-input-number v-model="form.warningMin" :controls="false" /><el-input-number v-model="form.warningMax" :controls="false" /><label>严重</label><el-input-number v-model="form.seriousMin" :controls="false" /><el-input-number v-model="form.seriousMax" :controls="false" /><label>危险</label><el-input-number v-model="form.criticalMin" :controls="false" /><el-input-number v-model="form.criticalMax" :controls="false" /></div></div>
        <div class="form-grid counts"><el-form-item label="连续触发次数"><el-input-number v-model="form.continuousCount" :min="1" :max="100" /></el-form-item><el-form-item label="连续恢复次数"><el-input-number v-model="form.recoveryCount" :min="1" :max="100" /></el-form-item><el-form-item label="启用规则"><el-switch v-model="form.enabled" /></el-form-item></div>
      </el-form>
      <template #footer><el-button @click="dialogOpen = false">取消</el-button><el-button type="primary" :loading="saving" @click="save">保存规则</el-button></template>
    </el-dialog>
  </div>
</template>

<style scoped>
.rule-overview { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }.rule-overview article { min-height: 82px; display: grid; grid-template-columns: 42px 1fr auto; align-items: center; gap: 12px; padding: 14px; }.rule-overview article > div { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 8px; color: var(--color-primary); background: #eaf3ff; }.rule-overview article > div.success { color: var(--color-success); background: #ecfdf5; }.rule-overview article > div.warning { color: var(--color-warning); background: #fffbeb; }.rule-overview span { color: var(--color-text-secondary); font-size: 13px; }.rule-overview strong { font-size: 24px; }
.scope-cell b,.scope-cell span { display: block; }.scope-cell span,.metric-code { margin-top: 3px; color: var(--color-text-muted); font-size: 11px; }.warning-text { color: var(--color-warning); }.danger-text { color: var(--color-danger); }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }.form-grid .wide { grid-column: 1 / -1; }.threshold-section { margin: 4px 0 20px; padding: 16px; border: 1px solid var(--color-border); border-radius: 8px; background: #f8fafc; }.threshold-section h4 { margin: 0 0 14px; }.threshold-grid { display: grid; grid-template-columns: 72px 1fr 1fr; gap: 10px 12px; align-items: center; }.threshold-grid > b { color: var(--color-text-secondary); font-size: 12px; }.threshold-grid label { font-size: 13px; }.threshold-grid .el-input-number { width: 100%; }.counts { grid-template-columns: 1fr 1fr 1fr; }.counts .el-input-number { width: 100%; }
@media (max-width: 700px) { .rule-overview { grid-template-columns: 1fr; }.form-grid,.counts { grid-template-columns: 1fr; }.form-grid .wide { grid-column: auto; } }
</style>
