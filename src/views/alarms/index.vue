<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { BellRing, CheckCheck, Eye, RefreshCw, X } from 'lucide-vue-next'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useRouter } from 'vue-router'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import {
  alarmApi,
  type AlarmListParams,
  type RiskAlarm,
  type RiskAlarmStatus,
} from '@/api/safety/alarm'
import type { RiskType } from '@/api/safety/evidence'
import { cameraApi, type CameraStream } from '@/api/safety/camera'
import { siteApi } from '@/api/resource/site'
import type { OptionItem } from '@/types/api'
import {
  alarmEventLabels,
  formatConfidence,
  formatDateTime,
  riskTypeLabels,
} from '@/utils/safetyLabels'

defineOptions({ name: 'RiskAlarmsView' })

const router = useRouter()
const rows = ref<RiskAlarm[]>([])
const sites = ref<OptionItem[]>([])
const cameras = ref<CameraStream[]>([])
const total = ref(0)
const loading = ref(false)
const detailLoading = ref(false)
const commandLoading = ref(false)
const commandDialogOpen = ref(false)
const drawerVisible = ref(false)
const detail = ref<RiskAlarm>()

const query = reactive<AlarmListParams>({
  cameraId: undefined,
  siteId: undefined,
  riskType: '',
  status: '',
  page: 1,
  size: 20,
})

const riskOptions = Object.entries(riskTypeLabels).map(([value, label]) => ({
  value: value as RiskType,
  label,
}))

const statusOptions: Array<{ label: string; value: RiskAlarmStatus }> = [
  { label: '待处理', value: 'OPEN' },
  { label: '已确认', value: 'ACKNOWLEDGED' },
  { label: '已关闭', value: 'CLOSED' },
]

async function load() {
  loading.value = true
  try {
    const result = await alarmApi.list({ ...query })
    rows.value = result.records
    total.value = result.total
  } finally {
    loading.value = false
  }
}

async function loadOptions() {
  const [siteOptions, cameraResult] = await Promise.all([
    siteApi.options(),
    cameraApi.list({ page: 1, size: 200, enabledStatus: '', streamStatus: '' }),
  ])
  sites.value = siteOptions
  cameras.value = cameraResult.records
}

async function openDetail(id: number) {
  drawerVisible.value = true
  detailLoading.value = true
  detail.value = undefined
  try {
    detail.value = await alarmApi.detail(id)
  } finally {
    detailLoading.value = false
  }
}

async function executeCommand(alarm: RiskAlarm, command: 'ACKNOWLEDGE' | 'CLOSE') {
  if (commandLoading.value || commandDialogOpen.value) return
  const acknowledging = command === 'ACKNOWLEDGE'
  let note = ''
  commandDialogOpen.value = true
  try {
    const result = await ElMessageBox.prompt(
      acknowledging ? '填写报警确认说明' : '填写报警关闭说明',
      acknowledging ? '确认风险报警' : '关闭风险报警',
      {
        confirmButtonText: acknowledging ? '确认报警' : '关闭报警',
        cancelButtonText: '取消',
        inputType: 'textarea',
        inputPlaceholder: '可填写现场处置情况',
        inputValidator: (value) => !value || value.length <= 500 || '处理说明不能超过 500 字',
        type: acknowledging ? 'warning' : 'info',
      },
    )
    note = typeof result === 'object' && 'value' in result ? String(result.value ?? '').trim() : ''
  } catch {
    return
  } finally {
    commandDialogOpen.value = false
  }

  commandLoading.value = true
  try {
    const updated = acknowledging
      ? await alarmApi.acknowledge(alarm.id, { version: alarm.version, ...(note ? { note } : {}) })
      : await alarmApi.close(alarm.id, { version: alarm.version, ...(note ? { note } : {}) })
    detail.value = updated
    ElMessage.success(acknowledging ? '报警已确认' : '报警已关闭')
    await load()
  } finally {
    commandLoading.value = false
  }
}

function openEvidence(evidenceId: number) {
  void router.push({ path: '/risk/evidence', query: { evidenceId: String(evidenceId) } })
}

function search() {
  query.page = 1
  void load()
}

function resetQuery() {
  Object.assign(query, {
    cameraId: undefined,
    siteId: undefined,
    riskType: '',
    status: '',
    page: 1,
  })
  void load()
}

onMounted(() => Promise.all([load(), loadOptions()]))
</script>

<template>
  <div class="page alarm-page">
    <PageHeader title="风险报警" description="跟踪已确认风险并记录处置过程">
      <el-button :icon="RefreshCw" :loading="loading" @click="load">刷新</el-button>
    </PageHeader>

    <div class="card search-card">
      <el-form inline>
        <el-form-item label="所属场地">
          <el-select
            v-model="query.siteId"
            clearable
            filterable
            placeholder="选择场地"
            style="width: 180px"
          >
            <el-option v-for="site in sites" :key="site.id" :label="site.name" :value="site.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="摄像头">
          <el-select
            v-model="query.cameraId"
            clearable
            filterable
            placeholder="选择摄像头"
            style="width: 200px"
          >
            <el-option
              v-for="camera in cameras"
              :key="camera.id"
              :label="camera.deviceName"
              :value="camera.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="风险类型">
          <el-select
            v-model="query.riskType"
            clearable
            placeholder="选择风险类型"
            style="width: 150px"
          >
            <el-option
              v-for="item in riskOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="报警状态">
          <el-select
            v-model="query.status"
            clearable
            placeholder="选择报警状态"
            style="width: 120px"
          >
            <el-option
              v-for="item in statusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
      </el-form>
    </div>

    <div class="card table-card">
      <div class="table-actions">
        <b>风险报警记录</b>
        <span class="muted">共 {{ total }} 条</span>
      </div>
      <el-table v-loading="loading" :data="rows">
        <el-table-column label="最近发生" min-width="168">
          <template #default="scope">{{ formatDateTime(scope.row.lastDetectedAt) }}</template>
        </el-table-column>
        <el-table-column prop="siteName" label="所属场地" min-width="160" />
        <el-table-column prop="deviceName" label="摄像头" min-width="160" />
        <el-table-column label="风险类型" min-width="130">
          <template #default="scope">{{ riskTypeLabels[scope.row.riskType as RiskType] }}</template>
        </el-table-column>
        <el-table-column label="最高置信度" width="112">
          <template #default="scope">{{ formatConfidence(scope.row.highestConfidence) }}</template>
        </el-table-column>
        <el-table-column prop="maxTargetCount" label="最大目标数" width="104" align="center" />
        <el-table-column prop="mergeCount" label="合并次数" width="92" align="center" />
        <el-table-column label="状态" width="104">
          <template #default="scope"><StatusTag :status="scope.row.status" /></template>
        </el-table-column>
        <el-table-column label="操作" fixed="right" width="196">
          <template #default="scope">
            <el-button link type="primary" :icon="Eye" @click="openDetail(scope.row.id)">
              详情
            </el-button>
            <el-button
              v-if="scope.row.status === 'OPEN'"
              v-permission="'safety:alarm:handle'"
              link
              type="primary"
              :icon="CheckCheck"
              :loading="commandLoading"
              :disabled="commandDialogOpen"
              @click="executeCommand(scope.row, 'ACKNOWLEDGE')"
            >
              确认
            </el-button>
            <el-button
              v-else-if="scope.row.status === 'ACKNOWLEDGED'"
              v-permission="'safety:alarm:handle'"
              link
              type="primary"
              :icon="X"
              :loading="commandLoading"
              :disabled="commandDialogOpen"
              @click="executeCommand(scope.row, 'CLOSE')"
            >
              关闭
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        v-model:current-page="query.page"
        v-model:page-size="query.size"
        :total="total"
        layout="total,sizes,prev,pager,next"
        class="alarm-pagination"
        @change="load"
      />
    </div>

    <el-drawer v-model="drawerVisible" title="风险报警详情" size="min(720px, 100%)">
      <div v-loading="detailLoading" class="alarm-detail">
        <template v-if="detail">
          <div class="alarm-summary">
            <span class="alarm-icon"><BellRing :size="24" aria-hidden="true" /></span>
            <div>
              <strong>{{ riskTypeLabels[detail.riskType] }}</strong>
              <span>{{ detail.deviceName }} · {{ detail.siteName }}</span>
            </div>
            <StatusTag :status="detail.status" />
          </div>

          <el-descriptions :column="2" border>
            <el-descriptions-item label="首次发生">
              {{ formatDateTime(detail.firstDetectedAt) }}
            </el-descriptions-item>
            <el-descriptions-item label="最近发生">
              {{ formatDateTime(detail.lastDetectedAt) }}
            </el-descriptions-item>
            <el-descriptions-item label="最高置信度">
              {{ formatConfidence(detail.highestConfidence) }}
            </el-descriptions-item>
            <el-descriptions-item label="最大目标数">{{ detail.maxTargetCount }}</el-descriptions-item>
            <el-descriptions-item label="证据数量">{{ detail.evidenceIds.length }}</el-descriptions-item>
            <el-descriptions-item label="合并次数">{{ detail.mergeCount }}</el-descriptions-item>
            <el-descriptions-item label="确认时间">
              {{ formatDateTime(detail.acknowledgedAt) }}
            </el-descriptions-item>
            <el-descriptions-item label="关闭时间">
              {{ formatDateTime(detail.closedAt) }}
            </el-descriptions-item>
          </el-descriptions>

          <section class="linked-evidence">
            <h3>关联证据</h3>
            <div class="evidence-links">
              <el-button
                v-for="evidenceId in detail.evidenceIds"
                :key="evidenceId"
                size="small"
                @click="openEvidence(evidenceId)"
              >
                证据 #{{ evidenceId }}
              </el-button>
              <span v-if="detail.evidenceIds.length === 0" class="muted">暂无关联证据</span>
            </div>
          </section>

          <section class="alarm-timeline">
            <h3>处理记录</h3>
            <el-timeline>
              <el-timeline-item
                v-for="event in detail.events"
                :key="event.eventId"
                :timestamp="formatDateTime(event.occurredAt)"
                placement="top"
              >
                <div class="event-title">
                  <strong>{{ alarmEventLabels[event.eventType] || event.eventType }}</strong>
                  <StatusTag :status="event.currentStatus" />
                </div>
                <p>{{ event.message || '状态已更新' }}</p>
                <small v-if="event.targetCount">
                  目标 {{ event.targetCount }} 个 · 置信度 {{ formatConfidence(event.confidence) }}
                </small>
              </el-timeline-item>
            </el-timeline>
          </section>

          <div v-if="detail.status !== 'CLOSED'" class="drawer-actions">
            <el-button
              v-if="detail.status === 'OPEN'"
              v-permission="'safety:alarm:handle'"
              type="primary"
              :icon="CheckCheck"
              :loading="commandLoading"
              :disabled="commandDialogOpen"
              @click="executeCommand(detail, 'ACKNOWLEDGE')"
            >
              确认报警
            </el-button>
            <el-button
              v-else
              v-permission="'safety:alarm:handle'"
              type="primary"
              :icon="X"
              :loading="commandLoading"
              :disabled="commandDialogOpen"
              @click="executeCommand(detail, 'CLOSE')"
            >
              关闭报警
            </el-button>
          </div>
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<style scoped>
.alarm-page {
  min-width: 0;
}

.alarm-pagination {
  justify-content: flex-end;
  margin-top: 16px;
}

.alarm-detail {
  min-height: 420px;
}

.alarm-summary {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  margin-bottom: 18px;
}

.alarm-summary strong,
.alarm-summary span {
  display: block;
}

.alarm-summary strong {
  font-size: 17px;
}

.alarm-summary div > span {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.alarm-icon {
  display: grid;
  width: 44px;
  height: 44px;
  place-items: center;
  border-radius: 8px;
  color: var(--color-danger);
  background: #fef2f2;
}

.linked-evidence,
.alarm-timeline {
  margin-top: 22px;
}

.linked-evidence h3,
.alarm-timeline h3 {
  margin: 0 0 14px;
  font-size: 16px;
}

.evidence-links {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.event-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.alarm-timeline p {
  margin: 8px 0 0;
  color: var(--color-text-secondary);
  line-height: 1.6;
}

.alarm-timeline small {
  display: block;
  margin-top: 6px;
  color: var(--color-text-muted);
}

.drawer-actions {
  display: flex;
  justify-content: flex-end;
  padding-top: 18px;
  border-top: 1px solid var(--color-border);
}
</style>
