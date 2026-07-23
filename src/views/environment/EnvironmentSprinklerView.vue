<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { environmentApi } from '@/api/environment'
import { deviceApi, type Device } from '@/api/resource/device'
import { deviceTypeApi } from '@/api/resource/deviceType'
import { useEnvironmentSites } from '@/composables/useEnvironmentSites'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import EmptyState from '@/components/environment/EmptyState.vue'
import type { SprinklerConfig, SprinklerDevice, SprinklerExecutionTask, SprinklerLink, SprinklerPlan, SprinklerTaskRecord } from '@/types/environment'

const siteId = ref(1)
const devices = ref<SprinklerDevice[]>([])
const executionTasks = ref<SprinklerExecutionTask[]>([])
const links = ref<SprinklerLink[]>([])
const plans = ref<SprinklerPlan[]>([])
const loading = ref(false)
const failed = ref(false)
const taskFailed = ref(false)
const deviceOptionsLoading = ref(false)
const deviceOptionsHint = ref('')
const environmentDevices = ref<Device[]>([])
const availableSprinklers = ref<SprinklerDevice[]>([])
const { sites, loadingSites, siteError, loadSites } = useEnvironmentSites()
const router = useRouter()

const config = ref<SprinklerConfig>({
  deviceId: 0, autoEnabled: true, controlMetric: 'PM25', startThreshold: 75, stopThreshold: 50, stopDelaySeconds: 600,
})
const link = ref({ environmentDeviceId: undefined as number | undefined, sprinklerDeviceId: undefined as number | undefined, enabled: true })
const plan = ref({ sprinklerDeviceId: undefined as number | undefined, action: 'START' as 'START' | 'STOP', scheduleTime: '08:00:00', enabled: true })

function isManualStatus(status: SprinklerDevice['status']) {
  return status === 'MANUAL_ON' || status === 'MANUAL_OFF'
}

function taskAction(task: SprinklerTaskRecord) {
  const action = task.commandType || task.action
  return action === 'START' ? '启动喷淋' : action === 'STOP' ? '停止喷淋' : action || '--'
}

function taskTime(task: SprinklerTaskRecord) {
  return task.executedAt || task.createdAt || '--'
}

const executionTaskLabels: Record<SprinklerExecutionTask['taskType'], string> = {
  MANUAL_START: '手动启动', MANUAL_STOP: '手动停止', AUTO_START: '自动启动',
  AUTO_STOP_DELAY: '恢复后延时停止', SCHEDULE_START: '定时启动', SCHEDULE_STOP: '定时停止',
}

function executionDeviceName(deviceId: number) {
  return devices.value.find(device => device.deviceId === deviceId)?.deviceName || `喷淋设备 ${deviceId}`
}

function executionTime(task: SprinklerExecutionTask) {
  return task.executedAt || task.scheduledAt || '--'
}

function executionStatus(task: SprinklerExecutionTask) {
  return task.status === 'EXECUTED' ? '已执行' : '等待执行'
}

function executionTaskLabel(task: SprinklerExecutionTask) {
  return executionTaskLabels[task.taskType]
}

function viewAlarm(alarmId: number) {
  router.push({ path: '/environment/alerts', query: { alarmId: String(alarmId) } })
}

function resetRelationForms() {
  link.value = { environmentDeviceId: undefined, sprinklerDeviceId: undefined, enabled: true }
  plan.value = { sprinklerDeviceId: undefined, action: 'START', scheduleTime: '08:00:00', enabled: true }
}

function setDeviceOptionsHint() {
  if (!environmentDevices.value.length && !availableSprinklers.value.length) deviceOptionsHint.value = '当前场地不存在可用的环境监测设备/喷淋设备，请先完成设备配置。'
  else if (!environmentDevices.value.length) deviceOptionsHint.value = '当前场地不存在可用的环境监测设备，请先完成设备配置。'
  else if (!availableSprinklers.value.length) deviceOptionsHint.value = '当前场地不存在可用的喷淋设备，请先完成设备配置。'
  else deviceOptionsHint.value = ''
}

async function loadDeviceOptions() {
  deviceOptionsLoading.value = true
  deviceOptionsHint.value = ''
  environmentDevices.value = []
  availableSprinklers.value = []
  try {
    const [devicePage, typeOptions] = await Promise.all([
      deviceApi.list({ siteId: siteId.value, page: 1, size: 200 }),
      deviceTypeApi.options(),
    ])
    const environmentTypeId = typeOptions.find(type => type.code.toUpperCase() === 'ENVIRONMENT')?.id
    const sprinklerTypeId = typeOptions.find(type => type.code.toUpperCase() === 'SPRINKLER')?.id
    const enabledDevices = devicePage.records.filter(device => device.enabledStatus === 'ENABLED')
    environmentDevices.value = environmentTypeId ? enabledDevices.filter(device => device.deviceTypeId === environmentTypeId) : []
    const sprinklerConfigs = new Map(devices.value.map(device => [device.deviceId, device]))
    availableSprinklers.value = sprinklerTypeId
      ? enabledDevices
        .filter(device => device.deviceTypeId === sprinklerTypeId)
        .map(device => sprinklerConfigs.get(device.id))
        .filter((device): device is SprinklerDevice => Boolean(device && device.autoEnabled && device.status !== 'MANUAL_OFF'))
      : []
    setDeviceOptionsHint()
  } catch {
    deviceOptionsHint.value = '当前场地不存在可用的环境监测设备/喷淋设备，请先完成设备配置。'
  } finally {
    deviceOptionsLoading.value = false
  }
}

async function load() {
  loading.value = true
  failed.value = false
  taskFailed.value = false
  const result = await Promise.allSettled([
    environmentApi.sprinklers(siteId.value),
    environmentApi.sprinklerLinks(siteId.value),
    environmentApi.sprinklerPlans(siteId.value),
    environmentApi.sprinklerTasks(siteId.value),
  ])
  if (result[0].status === 'fulfilled') devices.value = result[0].value
  else { devices.value = []; failed.value = true }
  if (!devices.value.some(device => device.deviceId === config.value.deviceId)) {
    config.value.deviceId = devices.value[0]?.deviceId || 0
  }
  links.value = result[1].status === 'fulfilled' ? result[1].value : []
  plans.value = result[2].status === 'fulfilled' ? result[2].value : []
  executionTasks.value = result[3].status === 'fulfilled' ? result[3].value : []
  taskFailed.value = result[3].status === 'rejected'
  await loadDeviceOptions()
  loading.value = false
}

async function control(device: SprinklerDevice, action: 'start' | 'stop' | 'release') {
  const text = action === 'start' ? '启动' : action === 'stop' ? '停止' : '释放人工控制'
  await ElMessageBox.confirm(`确认${text}喷淋设备？`, '喷淋控制确认')
  if (action === 'start') await environmentApi.startSprinkler(device.deviceId)
  else if (action === 'stop') await environmentApi.stopSprinkler(device.deviceId)
  else await environmentApi.releaseSprinklerManual(device.deviceId)
  ElMessage.success('控制指令已提交')
  await load()
}

async function save() {
  if (!devices.value.some(device => device.deviceId === config.value.deviceId)) {
    ElMessage.warning('请选择当前场地已接入的喷淋设备后再保存配置。')
    return
  }
  await environmentApi.updateSprinklerConfig(config.value)
  ElMessage.success('配置已保存')
}

async function addLink() {
  if (!link.value.environmentDeviceId || !link.value.sprinklerDeviceId) {
    ElMessage.warning('请选择环境监测设备和喷淋设备后再新增关联。')
    return
  }
  try {
    await environmentApi.createSprinklerLink({ environmentDeviceId: link.value.environmentDeviceId, sprinklerDeviceId: link.value.sprinklerDeviceId, enabled: link.value.enabled })
    ElMessage.success('设备关联已新增。')
    resetRelationForms()
    await load()
  } catch {
    ElMessage.error('设备关联提交失败，请确认当前场地设备配置后重试。')
  }
}

function isValidScheduleTime(value: string) {
  const matched = /^(\d{2}):(\d{2}):(\d{2})$/.exec(value)
  return Boolean(matched && Number(matched[1]) < 24 && Number(matched[2]) < 60 && Number(matched[3]) < 60)
}

async function addPlan() {
  if (!plan.value.sprinklerDeviceId) { ElMessage.warning('请选择喷淋设备后再新增计划。'); return }
  if (!['START', 'STOP'].includes(plan.value.action) || !isValidScheduleTime(plan.value.scheduleTime)) {
    ElMessage.warning('请选择有效的启动/停止动作和执行时间。')
    return
  }
  try {
    await environmentApi.createSprinklerPlan({ sprinklerDeviceId: plan.value.sprinklerDeviceId, action: plan.value.action, scheduleTime: plan.value.scheduleTime, enabled: plan.value.enabled })
    ElMessage.success('每日计划已新增。')
    resetRelationForms()
    await load()
  } catch {
    ElMessage.error('每日计划提交失败，请确认当前场地喷淋设备配置后重试。')
  }
}

async function changeSite() {
  resetRelationForms()
  await load()
}

async function initialize() {
  siteId.value = await loadSites(siteId.value)
  if (!siteError.value) await changeSite()
}

onMounted(initialize)
</script>

<template>
  <div class="page">
    <PageHeader title="自动喷淋" description="管理施工现场降尘喷淋自动策略、人工控制与定时任务。">
      <el-button type="primary" :loading="loading" :disabled="!!siteError" @click="load">刷新设备</el-button>
    </PageHeader>

    <section class="card search-card">
      <el-form inline>
        <el-form-item label="施工场地">
          <el-select v-model="siteId" :loading="loadingSites" filterable placeholder="请选择施工场地" @change="changeSite">
            <el-option v-for="site in sites" :key="site.id" :label="site.name" :value="site.id" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button type="primary" :loading="loading" :disabled="!!siteError" @click="load">查询</el-button></el-form-item>
      </el-form>
      <el-alert v-if="siteError" class="site-error" type="warning" :closable="false" :title="siteError" />
    </section>

    <section class="card table-card">
      <div class="table-actions sprinkler-table-heading">
        <div><strong>喷淋设备状态</strong><span>实时查看设备运行状态与人工接管情况</span></div>
        <el-tag type="info" effect="plain">共 {{ devices.length }} 台设备</el-tag>
      </div>
      <el-table v-if="devices.length" class="sprinkler-table" :data="devices">
        <el-table-column type="expand" width="52">
          <template #default="scope">
            <section class="sprinkler-detail">
              <el-alert v-if="scope.row.status === 'MANUAL_OFF'" type="info" :closable="false" show-icon title="人工接管中，自动策略已暂停" />
              <el-descriptions :column="3" border>
                <el-descriptions-item label="设备状态"><StatusTag :status="scope.row.status" /></el-descriptions-item>
                <el-descriptions-item label="自动策略"><span>{{ scope.row.status === 'MANUAL_OFF' ? '已暂停（需解除手动控制）' : scope.row.autoEnabled ? '已启用' : '已停用' }}</span></el-descriptions-item>
                <el-descriptions-item label="更新时间">{{ scope.row.updatedAt || '--' }}</el-descriptions-item>
              </el-descriptions>
              <h4>任务记录</h4>
              <el-table v-if="scope.row.tasks?.length" :data="scope.row.tasks" size="small">
                <el-table-column prop="id" label="任务编号" min-width="100" />
                <el-table-column label="任务动作" min-width="120"><template #default="taskScope">{{ taskAction(taskScope.row) }}</template></el-table-column>
                <el-table-column label="执行状态" min-width="120"><template #default="taskScope"><StatusTag v-if="taskScope.row.status" :status="taskScope.row.status" /><span v-else>--</span></template></el-table-column>
                <el-table-column label="执行时间" min-width="180"><template #default="taskScope">{{ taskTime(taskScope.row) }}</template></el-table-column>
                <el-table-column prop="message" label="说明" min-width="180" />
              </el-table>
              <el-empty v-else description="暂无任务记录" :image-size="56" />
            </section>
          </template>
        </el-table-column>
        <el-table-column prop="deviceId" label="设备编号" width="150" />
        <el-table-column prop="deviceName" label="设备名称" min-width="280" />
        <el-table-column label="运行状态" min-width="280"><template #default="scope"><div class="status-cell"><StatusTag :status="scope.row.status" /><span v-if="scope.row.status === 'MANUAL_OFF'" class="manual-off-hint">人工接管中，自动策略已暂停</span></div></template></el-table-column>
        <el-table-column label="自动状态" width="170"><template #default="scope"><span :class="['auto-state', { 'is-paused': scope.row.status === 'MANUAL_OFF' }]">{{ scope.row.status === 'MANUAL_OFF' ? '策略已暂停' : scope.row.autoEnabled ? '已启用' : '已停用' }}</span></template></el-table-column>
        <el-table-column label="控制" min-width="280" fixed="right"><template #default="scope"><div class="control-actions"><el-button link type="primary" @click="control(scope.row, 'start')">启动</el-button><el-button link type="danger" @click="control(scope.row, 'stop')">停止</el-button><el-button v-if="isManualStatus(scope.row.status)" link @click="control(scope.row, 'release')">解除手动控制</el-button></div></template></el-table-column>
      </el-table>
      <EmptyState v-else-if="!loading" :error="failed" :title="failed ? '喷淋设备加载失败' : '暂无喷淋设备'" />
    </section>

    <section class="card table-card execution-card">
      <div class="table-actions execution-heading"><div><strong>自动喷淋执行记录</strong><span class="muted">展示手动、自动与定时策略的执行情况</span></div><el-button plain :loading="loading" @click="load">刷新记录</el-button></div>
      <el-table v-if="executionTasks.length" class="execution-table" :data="executionTasks" stripe max-height="360">
        <el-table-column label="执行时间" min-width="190"><template #default="scope"><div :class="{ 'scheduled-time': scope.row.taskType === 'AUTO_STOP_DELAY' && !scope.row.executedAt }">{{ executionTime(scope.row) }}<small v-if="scope.row.taskType === 'AUTO_STOP_DELAY' && !scope.row.executedAt">预计执行时间</small></div></template></el-table-column>
        <el-table-column label="设备名称" min-width="180"><template #default="scope">{{ executionDeviceName(scope.row.deviceId) }}</template></el-table-column>
        <el-table-column label="动作" min-width="150"><template #default="scope">{{ executionTaskLabel(scope.row) }}</template></el-table-column>
        <el-table-column prop="reason" label="来源 / 原因" min-width="220" show-overflow-tooltip><template #default="scope">{{ scope.row.reason || '--' }}</template></el-table-column>
        <el-table-column label="状态" width="110"><template #default="scope"><el-tag :type="scope.row.status === 'EXECUTED' ? 'success' : 'warning'" effect="light">{{ executionStatus(scope.row) }}</el-tag></template></el-table-column>
        <el-table-column label="关联报警" width="120"><template #default="scope"><el-button v-if="scope.row.alarmId" link type="primary" @click="viewAlarm(scope.row.alarmId)">报警 #{{ scope.row.alarmId }}</el-button><span v-else>--</span></template></el-table-column>
      </el-table>
      <EmptyState v-else-if="!loading" :error="taskFailed" :title="taskFailed ? '喷淋执行记录加载失败' : '暂无喷淋执行记录'" description="设备产生手动、自动或定时执行任务后，将在此展示记录。" />
    </section>

    <section class="grid">
      <section class="card form-card">
        <h3>自动控制配置</h3>
        <el-form label-width="110px">
          <el-form-item label="喷淋设备"><el-select v-model="config.deviceId" :loading="loading" placeholder="请选择喷淋设备"><el-option v-for="device in devices" :key="device.deviceId" :label="`${device.deviceName}（${device.deviceId}）`" :value="device.deviceId" /></el-select></el-form-item>
          <el-form-item label="控制指标"><el-select v-model="config.controlMetric"><el-option label="PM2.5" value="PM25" /><el-option label="PM10" value="PM10" /></el-select></el-form-item>
          <el-form-item label="启动/停止阈值"><el-input-number v-model="config.startThreshold" /> / <el-input-number v-model="config.stopThreshold" /></el-form-item>
          <el-form-item label="延时停止(秒)"><el-input-number v-model="config.stopDelaySeconds" :min="0" /></el-form-item>
          <el-form-item label="自动控制"><el-switch v-model="config.autoEnabled" /></el-form-item>
          <el-button type="primary" :disabled="!config.deviceId || !devices.length" @click="save">保存配置</el-button>
        </el-form>
      </section>
      <section class="card form-card">
        <h3>设备关联与计划</h3>
        <el-alert v-if="deviceOptionsHint" class="device-options-hint" type="warning" :closable="false" :title="deviceOptionsHint" show-icon />
        <el-form inline>
          <el-select v-model="link.environmentDeviceId" :loading="deviceOptionsLoading" placeholder="请选择环境监测设备">
            <el-option v-for="device in environmentDevices" :key="device.id" :label="`${device.deviceName}（${device.deviceCode}）`" :value="device.id" />
          </el-select>
          <el-select v-model="link.sprinklerDeviceId" :loading="deviceOptionsLoading" placeholder="请选择喷淋设备">
            <el-option v-for="device in availableSprinklers" :key="device.deviceId" :label="`${device.deviceName}（${device.deviceId}）`" :value="device.deviceId" />
          </el-select>
          <el-button type="primary" :disabled="deviceOptionsLoading || !environmentDevices.length || !availableSprinklers.length || !link.environmentDeviceId || !link.sprinklerDeviceId" @click="addLink">新增关联</el-button>
        </el-form>
        <el-form inline>
          <el-select v-model="plan.sprinklerDeviceId" :loading="deviceOptionsLoading" placeholder="请选择喷淋设备">
            <el-option v-for="device in availableSprinklers" :key="device.deviceId" :label="`${device.deviceName}（${device.deviceId}）`" :value="device.deviceId" />
          </el-select>
          <el-select v-model="plan.action"><el-option label="启动" value="START" /><el-option label="停止" value="STOP" /></el-select>
          <el-time-picker v-model="plan.scheduleTime" value-format="HH:mm:ss" />
          <el-button type="primary" :disabled="deviceOptionsLoading || !availableSprinklers.length || !plan.sprinklerDeviceId || !plan.action || !isValidScheduleTime(plan.scheduleTime)" @click="addPlan">新增计划</el-button>
        </el-form>
        <p>已配置 {{ links.length }} 条设备关联、{{ plans.length }} 条每日计划。</p>
      </section>
    </section>
  </div>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.form-card { padding: 20px; }.form-card h3 { margin-top: 0; }
.el-select { width: 210px; }.device-options-hint { margin: 0 0 16px; }.site-error { margin-top: 4px; }
.sprinkler-table-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 12px; padding: 2px 2px 10px; }
.sprinkler-table-heading strong { display: block; color: var(--color-text-primary); font-size: 18px; line-height: 1.5; }.sprinkler-table-heading span { display: block; margin-top: 3px; color: var(--color-text-secondary); font-size: 13px; }
.sprinkler-table :deep(.el-table__header-wrapper th.el-table__cell) { height: 52px; background: #f7f9fc; color: #667085; font-weight: 600; }.sprinkler-table :deep(.el-table__body-wrapper td.el-table__cell) { padding: 15px 0; }.sprinkler-table :deep(.el-table__row:hover > td.el-table__cell) { background: #f8fbff; }
.status-cell { display: flex; align-items: center; gap: 8px; min-height: 28px; }.manual-off-hint { color: var(--el-color-primary); font-size: 12px; white-space: nowrap; }.auto-state { color: var(--el-color-success); font-weight: 500; }.auto-state.is-paused { color: var(--el-color-primary); }
.sprinkler-detail { padding: 8px 24px; }.sprinkler-detail h4 { margin: 16px 0 8px; }
.control-actions { display: inline-flex; align-items: center; gap: 16px; white-space: nowrap; }.control-actions .el-button + .el-button { margin-left: 0; }
.execution-card { margin-top: 16px; }.execution-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; }.execution-table :deep(.el-table__header-wrapper th.el-table__cell) { background: #f7f9fc; }.scheduled-time { color: var(--el-color-warning); font-weight: 600; }.scheduled-time small { display: block; margin-top: 3px; font-size: 12px; font-weight: 400; }
@media (max-width: 900px) { .grid { grid-template-columns: 1fr; } }
</style>
