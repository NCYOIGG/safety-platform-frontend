<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Eye, RefreshCw } from 'lucide-vue-next'
import { ElMessage } from 'element-plus'
import { useRoute } from 'vue-router'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import ProtectedEvidenceImage from '@/components/ProtectedEvidenceImage/ProtectedEvidenceImage.vue'
import EvidenceOverlay from '@/components/EvidenceOverlay/EvidenceOverlay.vue'
import RiskReviewPanel from '@/components/RiskReviewPanel/RiskReviewPanel.vue'
import {
  evidenceApi,
  type EvidenceActivityStatus,
  type EvidenceImageVariant,
  type EvidenceListParams,
  type EvidenceSnapshot,
  type EvidenceSnapshotType,
  type EvidenceStatus,
  type EvidenceSubjectKind,
  type RiskEvidence,
  type RiskType,
} from '@/api/safety/evidence'
import { cameraApi, type CameraStream } from '@/api/safety/camera'
import { siteApi } from '@/api/resource/site'
import type { OptionItem } from '@/types/api'
import {
  formatConfidence,
  formatDateTime,
  formatEventDuration,
  riskTypeLabels,
} from '@/utils/safetyLabels'

defineOptions({ name: 'RiskEvidenceView' })

const route = useRoute()
const rows = ref<RiskEvidence[]>([])
const sites = ref<OptionItem[]>([])
const cameras = ref<CameraStream[]>([])
const total = ref(0)
const loading = ref(false)
const detailLoading = ref(false)
const reviewSaving = ref(false)
const drawerVisible = ref(false)
const detail = ref<RiskEvidence>()
const imageVariant = ref<EvidenceImageVariant>('ORIGINAL')
const snapshotType = ref<EvidenceSnapshotType>('BEST')

const snapshotLabels: Record<EvidenceSnapshotType, string> = {
  FIRST: '首帧',
  BEST: '最佳帧',
  LATEST: '末帧',
}

const subjectKindLabels: Record<EvidenceSubjectKind, string> = {
  PERSON: '匿名人员',
  FIRE_SOURCE: '火源',
  REGION: '区域目标',
}

const query = reactive<EvidenceListParams>({
  cameraId: undefined,
  siteId: undefined,
  riskType: '',
  status: '',
  page: 1,
  size: 20,
})

const riskOptions: Array<{ label: string; value: RiskType }> = Object.entries(riskTypeLabels).map(
  ([value, label]) => ({ value: value as RiskType, label }),
)

const statusOptions: Array<{ label: string; value: EvidenceStatus }> = [
  { label: '待复核', value: 'PENDING_REVIEW' },
  { label: '已确认', value: 'CONFIRMED' },
  { label: '误报', value: 'FALSE_POSITIVE' },
]

function evidenceSnapshots(evidence: RiskEvidence): EvidenceSnapshot[] {
  if (evidence.snapshots?.length) return evidence.snapshots
  return [
    {
      snapshotType: 'BEST',
      detectedAt: evidence.detectedAt,
      confidence: evidence.confidence,
      originalImage: evidence.originalImage,
      annotatedImage: evidence.annotatedImage,
      boundingBoxes: evidence.boundingBoxes,
    },
  ]
}

const currentSnapshot = computed(() => {
  const evidence = detail.value
  if (!evidence) return undefined
  const snapshots = evidenceSnapshots(evidence)
  return snapshots.find((snapshot) => snapshot.snapshotType === snapshotType.value) ?? snapshots[0]
})

const requestedSnapshotType = computed(() =>
  detail.value?.snapshots?.length ? currentSnapshot.value?.snapshotType : undefined,
)

const snapshotOptions = computed(() => {
  const available = new Set(
    detail.value ? evidenceSnapshots(detail.value).map((item) => item.snapshotType) : [],
  )
  return (Object.entries(snapshotLabels) as Array<[EvidenceSnapshotType, string]>).map(
    ([value, label]) => ({ value, label, disabled: !available.has(value) }),
  )
})

const imageVariantOptions = computed(() => [
  { label: '目标框视图', value: 'ORIGINAL' },
  {
    label: '标注图片',
    value: 'ANNOTATED',
    disabled: !currentSnapshot.value?.annotatedImage,
  },
])

const currentImage = computed(() => {
  const snapshot = currentSnapshot.value
  if (!snapshot) return undefined
  return imageVariant.value === 'ANNOTATED' && snapshot.annotatedImage
    ? snapshot.annotatedImage
    : snapshot.originalImage
})

function firstDetectedAt(evidence: RiskEvidence) {
  return evidence.firstDetectedAt || evidence.detectedAt
}

function lastDetectedAt(evidence: RiskEvidence) {
  return evidence.lastDetectedAt || evidence.detectedAt
}

function activityStatus(evidence: RiskEvidence): EvidenceActivityStatus {
  return evidence.activityStatus || 'ENDED'
}

function occurrenceCount(evidence: RiskEvidence) {
  return evidence.occurrenceCount ?? 1
}

function subjectKindLabel(evidence: RiskEvidence) {
  const kind =
    evidence.subjectKind || (evidence.riskType === 'OPEN_FLAME' ? 'FIRE_SOURCE' : 'PERSON')
  return subjectKindLabels[kind]
}

function formatDuration(evidence: RiskEvidence) {
  return formatEventDuration(firstDetectedAt(evidence), lastDetectedAt(evidence))
}

async function load() {
  loading.value = true
  try {
    const result = await evidenceApi.list({ ...query })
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
  imageVariant.value = 'ORIGINAL'
  snapshotType.value = 'BEST'
  try {
    const result = await evidenceApi.detail(id)
    detail.value = result
    const snapshots = evidenceSnapshots(result)
    if (!snapshots.some((snapshot) => snapshot.snapshotType === 'BEST')) {
      snapshotType.value = snapshots[0]?.snapshotType ?? 'BEST'
    }
  } finally {
    detailLoading.value = false
  }
}

async function review(decision: 'CONFIRMED' | 'FALSE_POSITIVE', comment: string) {
  if (!detail.value) return
  reviewSaving.value = true
  try {
    const result = await evidenceApi.review(detail.value.id, {
      decision,
      version: detail.value.version,
      ...(comment ? { comment } : {}),
    })
    detail.value = result.evidence
    ElMessage.success(
      decision === 'CONFIRMED'
        ? result.alarmId
          ? `风险已确认，关联报警编号 ${result.alarmId}`
          : '风险已确认'
        : '已标记为误报',
    )
    await load()
  } finally {
    reviewSaving.value = false
  }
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

onMounted(async () => {
  await Promise.all([load(), loadOptions()])
  const requestedId = Number(route.query.evidenceId)
  if (Number.isInteger(requestedId) && requestedId > 0) await openDetail(requestedId)
})
</script>

<template>
  <div class="page evidence-page">
    <PageHeader title="风险证据" description="查看 AI 检测结果并完成人工复核">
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
        <el-form-item label="复核状态">
          <el-select
            v-model="query.status"
            clearable
            placeholder="选择复核状态"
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
        <b>AI 风险证据</b>
        <span class="muted">共 {{ total }} 个聚合事件</span>
      </div>
      <el-table v-loading="loading" :data="rows">
        <el-table-column label="事件时段" min-width="214">
          <template #default="scope">
            <div class="event-time-cell">
              <span>{{ formatDateTime(firstDetectedAt(scope.row)) }}</span>
              <small v-if="firstDetectedAt(scope.row) !== lastDetectedAt(scope.row)">
                至 {{ formatDateTime(lastDetectedAt(scope.row)) }} · {{ formatDuration(scope.row) }}
              </small>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="siteName" label="所属场地" min-width="160" />
        <el-table-column prop="deviceName" label="摄像头" min-width="160" />
        <el-table-column label="风险类型" min-width="130">
          <template #default="scope">{{ riskTypeLabels[scope.row.riskType as RiskType] }}</template>
        </el-table-column>
        <el-table-column label="最高置信度" width="112">
          <template #default="scope">{{ formatConfidence(scope.row.confidence) }}</template>
        </el-table-column>
        <el-table-column label="命中次数" width="92" align="center">
          <template #default="scope">{{ occurrenceCount(scope.row) }}</template>
        </el-table-column>
        <el-table-column label="事件状态" width="96">
          <template #default="scope"><StatusTag :status="activityStatus(scope.row)" /></template>
        </el-table-column>
        <el-table-column
          prop="modelVersion"
          label="模型版本"
          min-width="150"
          show-overflow-tooltip
        />
        <el-table-column label="复核状态" width="104">
          <template #default="scope"><StatusTag :status="scope.row.status" /></template>
        </el-table-column>
        <el-table-column label="操作" fixed="right" width="96">
          <template #default="scope">
            <el-button
              v-permission="'safety:evidence:list'"
              link
              type="primary"
              :icon="Eye"
              @click="openDetail(scope.row.id)"
            >
              详情
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        v-model:current-page="query.page"
        v-model:page-size="query.size"
        :total="total"
        layout="total,sizes,prev,pager,next"
        class="evidence-pagination"
        @change="load"
      />
    </div>

    <el-drawer v-model="drawerVisible" title="风险事件详情" size="min(820px, 100%)">
      <div v-loading="detailLoading" class="evidence-detail">
        <template v-if="detail">
          <div class="detail-toolbar">
            <div>
              <strong>{{ riskTypeLabels[detail.riskType] }}</strong>
              <span>{{ detail.deviceName }} · {{ detail.siteName }}</span>
            </div>
            <div class="snapshot-controls">
              <el-segmented
                v-model="snapshotType"
                :options="snapshotOptions"
                aria-label="选择事件快照"
                @change="imageVariant = currentSnapshot?.annotatedImage ? imageVariant : 'ORIGINAL'"
              />
              <el-segmented
                v-model="imageVariant"
                :options="imageVariantOptions"
                aria-label="选择证据图片类型"
              />
            </div>
          </div>

          <ProtectedEvidenceImage
            :key="`${detail.id}-${snapshotType}-${imageVariant}`"
            :evidence-id="detail.id"
            :variant="imageVariant"
            :snapshot="requestedSnapshotType"
            :alt="`${riskTypeLabels[detail.riskType]}证据图片`"
            :width="currentSnapshot?.originalImage.width || detail.originalImage.width"
            :height="currentSnapshot?.originalImage.height || detail.originalImage.height"
          >
            <EvidenceOverlay
              v-if="imageVariant === 'ORIGINAL'"
              :risk-type="detail.riskType"
              :boxes="currentSnapshot?.boundingBoxes || detail.boundingBoxes"
            />
          </ProtectedEvidenceImage>

          <el-descriptions :column="2" border class="evidence-meta">
            <el-descriptions-item label="首次发现">
              {{ formatDateTime(firstDetectedAt(detail)) }}
            </el-descriptions-item>
            <el-descriptions-item label="最近发现">
              {{ formatDateTime(lastDetectedAt(detail)) }}
            </el-descriptions-item>
            <el-descriptions-item label="复核状态">
              <StatusTag :status="detail.status" />
            </el-descriptions-item>
            <el-descriptions-item label="事件状态">
              <StatusTag :status="activityStatus(detail)" />
            </el-descriptions-item>
            <el-descriptions-item label="命中次数">{{
              occurrenceCount(detail)
            }}</el-descriptions-item>
            <el-descriptions-item label="持续时间">{{
              formatDuration(detail)
            }}</el-descriptions-item>
            <el-descriptions-item label="跟踪主体">
              {{ subjectKindLabel(detail) }}
            </el-descriptions-item>
            <el-descriptions-item label="当前快照">
              {{ snapshotLabels[snapshotType] }} · {{ formatDateTime(currentSnapshot?.detectedAt) }}
            </el-descriptions-item>
            <el-descriptions-item label="置信度">
              {{ formatConfidence(currentSnapshot?.confidence ?? detail.confidence) }}
            </el-descriptions-item>
            <el-descriptions-item label="目标数量">{{ detail.targetCount }}</el-descriptions-item>
            <el-descriptions-item label="模型版本">{{ detail.modelVersion }}</el-descriptions-item>
            <el-descriptions-item label="推理编号">{{ detail.inferenceId }}</el-descriptions-item>
            <el-descriptions-item label="图片尺寸">
              {{ currentImage?.width || detail.originalImage.width }} ×
              {{ currentImage?.height || detail.originalImage.height }}
            </el-descriptions-item>
            <el-descriptions-item label="文件大小">
              {{ ((currentImage?.sizeBytes || detail.originalImage.sizeBytes) / 1024).toFixed(1) }}
              KB
            </el-descriptions-item>
            <el-descriptions-item label="SHA-256" :span="2">
              <span class="hash-value">{{
                currentImage?.sha256 || detail.originalImage.sha256
              }}</span>
            </el-descriptions-item>
          </el-descriptions>

          <RiskReviewPanel :evidence="detail" :saving="reviewSaving" @review="review" />
        </template>
      </div>
    </el-drawer>
  </div>
</template>

<style scoped>
.evidence-page {
  min-width: 0;
}

.evidence-pagination {
  justify-content: flex-end;
  margin-top: 16px;
}

.evidence-detail {
  min-height: 420px;
  padding-top: 4px;
}

.detail-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
}

.detail-toolbar strong,
.detail-toolbar span {
  display: block;
}

.snapshot-controls {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 10px;
}

.event-time-cell {
  display: flex;
  flex-direction: column;
  gap: 3px;
  line-height: 1.35;
}

.event-time-cell small {
  color: var(--color-text-secondary);
  font-size: 12px;
}

.detail-toolbar strong {
  font-size: 17px;
}

.detail-toolbar span {
  margin-top: 4px;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.evidence-meta {
  margin: 18px 0;
}

.hash-value {
  display: block;
  overflow-wrap: anywhere;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12px;
}

@media (max-width: 760px) {
  .detail-toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .snapshot-controls {
    align-items: stretch;
    flex-direction: column;
  }

  :deep(.el-descriptions__body .el-descriptions__table) {
    table-layout: fixed;
  }
}
</style>
