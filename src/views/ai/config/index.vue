<script setup lang="ts">
import axios from 'axios'
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Play, RefreshCw, Save, Search, Settings2, Square } from 'lucide-vue-next'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import {
  aiTaskApi,
  type AiTask,
  type AiTaskRuntimeStatus,
  type UpdateAiTaskRequest,
} from '@/api/safety/aiTask'
import { riskRuleApi, type AiRiskRule, type UpdateAiRiskRuleRequest } from '@/api/safety/riskRule'
import type { RiskType } from '@/api/safety/evidence'
import { useAuthStore } from '@/stores/auth'
import { riskTypeLabels } from '@/utils/safetyLabels'

defineOptions({ name: 'AiTaskConfigView' })

type EnabledFilter = '' | 'ENABLED' | 'DISABLED'
type RuntimeFilter = '' | AiTaskRuntimeStatus

interface TaskForm {
  frameIntervalSeconds: number
  timeoutMs: number
  version: number
}

const rows = ref<AiTask[]>([])
const riskRules = ref<AiRiskRule[]>([])
const loading = ref(false)
const riskRuleLoading = ref(false)
const loadError = ref('')
const riskRuleLoadError = ref('')
const dialogVisible = ref(false)
const saving = ref(false)
const detailLoadingId = ref<number>()
const actionLoading = ref('')
const savingRiskType = ref<RiskType>()
const editing = ref<AiTask>()
const formRef = ref<FormInstance>()
const keyword = ref('')
const enabledFilter = ref<EnabledFilter>('')
const runtimeFilter = ref<RuntimeFilter>('')
const auth = useAuthStore()

const form = reactive<TaskForm>({
  frameIntervalSeconds: 5,
  timeoutMs: 3000,
  version: 0,
})

const rules: FormRules<TaskForm> = {
  frameIntervalSeconds: [
    { required: true, message: '请输入抽帧间隔', trigger: 'change' },
    {
      type: 'number',
      min: 1,
      max: 3600,
      message: '抽帧间隔必须为 1 至 3600 秒',
      trigger: 'change',
    },
  ],
  timeoutMs: [
    { required: true, message: '请输入抓帧超时时间', trigger: 'change' },
    {
      type: 'number',
      min: 500,
      max: 15000,
      message: '抓帧超时必须为 500 至 15000 毫秒',
      trigger: 'change',
    },
  ],
}

const filteredRows = computed(() => {
  const text = keyword.value.trim().toLocaleLowerCase('zh-CN')
  return rows.value.filter((row) => {
    const matchesKeyword =
      !text ||
      [row.cameraName, row.deviceCode, row.siteName].some((value) =>
        value.toLocaleLowerCase('zh-CN').includes(text),
      )
    const matchesEnabled =
      !enabledFilter.value || (enabledFilter.value === 'ENABLED' ? row.enabled : !row.enabled)
    const matchesRuntime = !runtimeFilter.value || row.runtimeStatus === runtimeFilter.value
    return matchesKeyword && matchesEnabled && matchesRuntime
  })
})

const summary = computed(() => ({
  total: rows.value.length,
  enabled: rows.value.filter((row) => row.enabled).length,
  running: rows.value.filter((row) => row.runtimeStatus === 'RUNNING').length,
  error: rows.value.filter((row) => row.runtimeStatus === 'ERROR').length,
}))

const canUpdateRiskRules = computed(() => auth.hasPermission('safety:ai-config:update'))
const orderedRiskRules = computed(() => {
  const order = Object.keys(riskTypeLabels) as RiskType[]
  return [...riskRules.value].sort(
    (left, right) => order.indexOf(left.riskType) - order.indexOf(right.riskType),
  )
})

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    rows.value = await aiTaskApi.list()
  } catch {
    loadError.value = 'AI 任务列表加载失败，请检查服务状态后重试。'
  } finally {
    loading.value = false
  }
}

async function loadRiskRules() {
  riskRuleLoading.value = true
  riskRuleLoadError.value = ''
  try {
    riskRules.value = (await riskRuleApi.list()).map((rule) => ({ ...rule }))
  } catch {
    riskRuleLoadError.value = '风险识别规则加载失败，请检查服务状态后重试。'
  } finally {
    riskRuleLoading.value = false
  }
}

async function loadPage() {
  await Promise.allSettled([load(), loadRiskRules()])
}

function resetFilters() {
  keyword.value = ''
  enabledFilter.value = ''
  runtimeFilter.value = ''
}

function replaceTask(task: AiTask) {
  const index = rows.value.findIndex((item) => item.cameraId === task.cameraId)
  if (index >= 0) rows.value.splice(index, 1, task)
  else rows.value.push(task)
}

async function openEdit(row: AiTask) {
  detailLoadingId.value = row.cameraId
  try {
    const detail = await aiTaskApi.detail(row.cameraId)
    editing.value = detail
    Object.assign(form, {
      frameIntervalSeconds: detail.frameIntervalSeconds,
      timeoutMs: detail.timeoutMs,
      version: detail.version,
    } satisfies TaskForm)
    dialogVisible.value = true
    void nextTick(() => formRef.value?.clearValidate())
  } finally {
    detailLoadingId.value = undefined
  }
}

async function save() {
  await formRef.value?.validate()
  if (!editing.value) return

  saving.value = true
  try {
    const payload: UpdateAiTaskRequest = {
      frameIntervalSeconds: form.frameIntervalSeconds,
      timeoutMs: form.timeoutMs,
      version: form.version,
    }
    const result = await aiTaskApi.update(editing.value.cameraId, payload)
    replaceTask(result)
    dialogVisible.value = false
    ElMessage.success('AI 任务参数已更新')
  } finally {
    saving.value = false
  }
}

async function changeTaskState(row: AiTask, action: 'start' | 'stop') {
  const starting = action === 'start'
  try {
    await ElMessageBox.confirm(
      starting
        ? `确定启动“${row.cameraName}”的 AI 抽帧任务吗？`
        : `确定停止“${row.cameraName}”的 AI 抽帧任务吗？正在执行的抓帧将被取消。`,
      starting ? '启动任务确认' : '停止任务确认',
      {
        confirmButtonText: starting ? '确认启动' : '确认停止',
        cancelButtonText: '取消',
        type: starting ? 'info' : 'warning',
      },
    )
  } catch {
    return
  }

  actionLoading.value = `${action}-${row.cameraId}`
  try {
    const result = starting
      ? await aiTaskApi.start(row.cameraId)
      : await aiTaskApi.stop(row.cameraId)
    replaceTask(result)
    ElMessage.success(starting ? 'AI 抽帧任务已启动' : 'AI 抽帧任务已停止')
  } finally {
    actionLoading.value = ''
  }
}

async function saveRiskRule(row: AiRiskRule) {
  if (
    typeof row.confidenceThreshold !== 'number' ||
    !Number.isFinite(row.confidenceThreshold) ||
    row.confidenceThreshold < 0.5 ||
    row.confidenceThreshold > 1
  ) {
    ElMessage.warning('置信度阈值必须是 0.50 到 1.00 之间的数字')
    return
  }
  savingRiskType.value = row.riskType
  try {
    const payload: UpdateAiRiskRuleRequest = {
      enabled: row.enabled,
      confidenceThreshold: row.confidenceThreshold,
      version: row.version,
    }
    const result = await riskRuleApi.update(row.riskType, payload)
    const index = riskRules.value.findIndex((item) => item.riskType === result.riskType)
    if (index >= 0) riskRules.value.splice(index, 1, { ...result })
    ElMessage.success(`${riskTypeLabels[result.riskType]}规则已更新`)
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 409) {
      await loadRiskRules()
      return
    }
    throw error
  } finally {
    savingRiskType.value = undefined
  }
}

function formatTime(value: string | null) {
  return value ? value.replace('T', ' ').slice(0, 19) : '暂无'
}

onMounted(loadPage)
</script>

<template>
  <div class="page ai-config-page">
    <PageHeader title="AI 任务配置" description="配置摄像头抽帧任务与风险识别规则">
      <el-tooltip content="刷新任务状态" placement="bottom">
        <el-button
          :icon="RefreshCw"
          circle
          aria-label="刷新任务状态"
          :loading="loading || riskRuleLoading"
          @click="loadPage"
        />
      </el-tooltip>
    </PageHeader>

    <div class="card task-card">
      <div class="summary-band" aria-label="AI 任务概况">
        <div class="summary-item">
          <span>任务总数</span><strong>{{ summary.total }}</strong>
        </div>
        <div class="summary-item">
          <span>已启用</span><strong class="success-value">{{ summary.enabled }}</strong>
        </div>
        <div class="summary-item">
          <span>正在抽帧</span><strong class="warning-value">{{ summary.running }}</strong>
        </div>
        <div class="summary-item">
          <span>运行异常</span><strong class="danger-value">{{ summary.error }}</strong>
        </div>
      </div>

      <div class="filter-bar">
        <el-input
          v-model="keyword"
          :prefix-icon="Search"
          clearable
          placeholder="搜索摄像头、设备编号或场地"
          aria-label="搜索 AI 任务"
        />
        <el-select v-model="enabledFilter" aria-label="筛选启用状态">
          <el-option label="全部启用状态" value="" />
          <el-option label="已启用" value="ENABLED" />
          <el-option label="已停用" value="DISABLED" />
        </el-select>
        <el-select v-model="runtimeFilter" aria-label="筛选运行状态">
          <el-option label="全部运行状态" value="" />
          <el-option label="已停止" value="STOPPED" />
          <el-option label="待命" value="IDLE" />
          <el-option label="抽帧中" value="RUNNING" />
          <el-option label="运行异常" value="ERROR" />
        </el-select>
        <el-button @click="resetFilters">重置</el-button>
      </div>

      <el-alert
        v-if="loadError"
        :title="loadError"
        type="error"
        show-icon
        :closable="false"
        class="load-alert"
      />

      <div class="table-actions">
        <b>摄像头 AI 抽帧任务</b>
        <span class="muted">当前显示 {{ filteredRows.length }} 条</span>
      </div>

      <el-table
        v-loading="loading"
        :data="filteredRows"
        row-key="cameraId"
        empty-text="暂无符合条件的 AI 任务"
      >
        <el-table-column prop="cameraName" label="摄像头" min-width="168" show-overflow-tooltip>
          <template #default="scope">
            <div class="camera-cell">
              <strong>{{ scope.row.cameraName }}</strong>
              <span>{{ scope.row.deviceCode }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="siteName" label="所属场地" min-width="160" show-overflow-tooltip />
        <el-table-column label="启用状态" width="100">
          <template #default="scope">
            <StatusTag :status="scope.row.enabled ? 'ENABLED' : 'DISABLED'" />
          </template>
        </el-table-column>
        <el-table-column label="运行状态" width="108">
          <template #default="scope"><StatusTag :status="scope.row.runtimeStatus" /></template>
        </el-table-column>
        <el-table-column label="抽帧间隔" width="104" align="right">
          <template #default="scope"
            ><span class="number-cell">{{ scope.row.frameIntervalSeconds }} 秒</span></template
          >
        </el-table-column>
        <el-table-column label="抓帧超时" width="116" align="right">
          <template #default="scope"
            ><span class="number-cell">{{ scope.row.timeoutMs }} 毫秒</span></template
          >
        </el-table-column>
        <el-table-column label="累计帧" width="92" align="right">
          <template #default="scope"
            ><span class="number-cell">{{ scope.row.totalFrames }}</span></template
          >
        </el-table-column>
        <el-table-column label="连续失败" width="92" align="right">
          <template #default="scope">
            <span :class="['number-cell', { 'danger-value': scope.row.consecutiveFailures > 0 }]">
              {{ scope.row.consecutiveFailures }}
            </span>
          </template>
        </el-table-column>
        <el-table-column label="最后成功" width="168">
          <template #default="scope">{{ formatTime(scope.row.lastSuccessAt) }}</template>
        </el-table-column>
        <el-table-column label="最后错误" min-width="220" show-overflow-tooltip>
          <template #default="scope">
            <span :class="{ 'error-text': scope.row.lastError }">{{
              scope.row.lastError || '无'
            }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" fixed="right" width="206">
          <template #default="scope">
            <el-button
              v-permission="'safety:ai-config:update'"
              link
              type="primary"
              :icon="Settings2"
              :loading="detailLoadingId === scope.row.cameraId"
              @click="openEdit(scope.row)"
            >
              编辑
            </el-button>
            <el-button
              v-if="!scope.row.enabled"
              v-permission="'safety:ai-config:update'"
              link
              type="primary"
              :icon="Play"
              :loading="actionLoading === `start-${scope.row.cameraId}`"
              @click="changeTaskState(scope.row, 'start')"
            >
              启动
            </el-button>
            <el-button
              v-else
              v-permission="'safety:ai-config:update'"
              link
              type="danger"
              :icon="Square"
              :loading="actionLoading === `stop-${scope.row.cameraId}`"
              @click="changeTaskState(scope.row, 'stop')"
            >
              停止
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="card risk-rule-card">
      <div class="rule-heading">
        <div>
          <b>风险识别规则</b>
        </div>
        <span class="muted">{{ riskRules.filter((rule) => rule.enabled).length }} 项已启用</span>
      </div>

      <el-alert
        v-if="riskRuleLoadError"
        :title="riskRuleLoadError"
        type="error"
        show-icon
        :closable="false"
        class="load-alert"
      />

      <el-table
        v-loading="riskRuleLoading"
        :data="orderedRiskRules"
        row-key="riskType"
        empty-text="暂无风险识别规则"
      >
        <el-table-column label="风险类型" min-width="150">
          <template #default="scope">
            <strong class="rule-name">{{ riskTypeLabels[scope.row.riskType as RiskType] }}</strong>
          </template>
        </el-table-column>
        <el-table-column label="启用状态" width="120">
          <template #default="scope">
            <el-switch
              v-model="scope.row.enabled"
              :disabled="!canUpdateRiskRules"
              inline-prompt
              active-text="启用"
              inactive-text="停用"
              :aria-label="`${riskTypeLabels[scope.row.riskType as RiskType]}启用状态`"
            />
          </template>
        </el-table-column>
        <el-table-column label="置信度阈值" min-width="200">
          <template #default="scope">
            <div class="threshold-cell">
              <el-input-number
                v-model="scope.row.confidenceThreshold"
                :min="0.5"
                :max="1"
                :step="0.05"
                :precision="2"
                value-on-clear="min"
                controls-position="right"
                :disabled="!canUpdateRiskRules"
                :aria-label="`${riskTypeLabels[scope.row.riskType as RiskType]}置信度阈值`"
              />
              <span>{{ Math.round(scope.row.confidenceThreshold * 100) }}%</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="配置版本" width="96" align="center">
          <template #default="scope"
            ><span class="version-value">v{{ scope.row.version }}</span></template
          >
        </el-table-column>
        <el-table-column label="更新时间" min-width="156">
          <template #default="scope">{{ formatTime(scope.row.updatedAt || null) }}</template>
        </el-table-column>
        <el-table-column label="操作" fixed="right" width="108">
          <template #default="scope">
            <el-button
              v-permission="'safety:ai-config:update'"
              link
              type="primary"
              :icon="Save"
              :loading="savingRiskType === scope.row.riskType"
              @click="saveRiskRule(scope.row)"
            >
              保存规则
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <el-dialog v-model="dialogVisible" title="编辑 AI 任务参数" width="560px" destroy-on-close>
      <div v-if="editing" class="dialog-context">
        <strong>{{ editing.cameraName }}</strong>
        <span>{{ editing.siteName }} · {{ editing.deviceCode }}</span>
      </div>
      <el-alert
        title="参数保存后将在下一次调度时生效，不会自动启动已停止的任务。"
        type="info"
        :closable="false"
        show-icon
        class="dialog-alert"
      />
      <el-form ref="formRef" :model="form" :rules="rules" label-width="116px">
        <el-form-item label="抽帧间隔" prop="frameIntervalSeconds">
          <el-input-number
            v-model="form.frameIntervalSeconds"
            :min="1"
            :max="3600"
            :step="1"
            controls-position="right"
            class="full-width"
          />
          <span class="form-hint">单位：秒，默认 5 秒</span>
        </el-form-item>
        <el-form-item label="抓帧超时" prop="timeoutMs">
          <el-input-number
            v-model="form.timeoutMs"
            :min="500"
            :max="15000"
            :step="500"
            controls-position="right"
            class="full-width"
          />
          <span class="form-hint">单位：毫秒，允许 500 至 15000 毫秒</span>
        </el-form-item>
        <el-form-item label="配置版本">
          <span class="version-value">v{{ form.version }}</span>
          <span class="form-hint inline-hint">保存时用于并发冲突校验</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button
          v-permission="'safety:ai-config:update'"
          type="primary"
          :loading="saving"
          @click="save"
        >
          保存配置
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.ai-config-page {
  min-width: 0;
}

.task-card {
  min-width: 0;
  padding: 0 16px 16px;
  overflow: hidden;
}

.risk-rule-card {
  min-width: 0;
  margin-top: 16px;
  padding: 0 16px 16px;
  overflow: hidden;
}

.rule-heading {
  display: flex;
  min-height: 66px;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  border-bottom: 1px solid var(--color-border);
}

.rule-heading > div {
  min-width: 0;
}

.rule-heading b,
.rule-heading span {
  display: block;
}

.rule-name {
  color: var(--color-text-primary);
  font-weight: 600;
}

.threshold-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.threshold-cell .el-input-number {
  width: 136px;
}

.threshold-cell span {
  min-width: 38px;
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}

.summary-band {
  display: flex;
  min-height: 58px;
  align-items: center;
  gap: 32px;
  border-bottom: 1px solid var(--color-border);
}

.summary-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  color: var(--color-text-secondary);
  font-size: 13px;
  white-space: nowrap;
}

.summary-item strong {
  color: var(--color-text-primary);
  font-size: 20px;
}

.success-value {
  color: #22c55e !important;
}

.warning-value {
  color: #f59e0b !important;
}

.danger-value,
.error-text {
  color: #ef4444 !important;
}

.filter-bar {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) 150px 160px auto;
  gap: 10px;
  align-items: center;
  padding: 14px 0;
  border-bottom: 1px solid var(--color-border);
}

.load-alert {
  margin-top: 14px;
}

.camera-cell {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 3px;
}

.camera-cell strong,
.camera-cell span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.camera-cell strong {
  color: var(--color-text-primary);
  font-weight: 600;
}

.camera-cell span {
  color: var(--color-text-secondary);
  font-size: 12px;
}

.number-cell {
  color: var(--color-text-primary);
  font-variant-numeric: tabular-nums;
}

.dialog-context {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 14px;
}

.dialog-context span,
.form-hint {
  color: var(--color-text-secondary);
  font-size: 12px;
}

.dialog-alert {
  margin-bottom: 18px;
}

.form-hint {
  display: block;
  width: 100%;
  margin-top: 5px;
  line-height: 1.5;
}

.inline-hint {
  display: inline;
  width: auto;
  margin: 0 0 0 10px;
}

.version-value {
  color: var(--color-text-primary);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

@media (max-width: 900px) {
  .summary-band {
    gap: 18px;
    overflow-x: auto;
  }

  .filter-bar {
    grid-template-columns: 1fr 1fr;
  }

  .filter-bar > :first-child {
    grid-column: 1 / -1;
  }

  :deep(.el-dialog) {
    width: calc(100vw - 32px) !important;
  }

  .rule-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: 6px;
    padding: 14px 0;
  }
}
</style>
