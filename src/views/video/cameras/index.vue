<script setup lang="ts">
import { nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Plus, RadioTower } from 'lucide-vue-next'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import {
  cameraApi,
  type CameraListParams,
  type CameraStream,
  type EnabledStatus,
  type UpdateCameraRequest,
} from '@/api/safety/camera'
import { siteApi } from '@/api/resource/site'
import { deviceApi, type Device } from '@/api/resource/device'
import { deviceTypeApi } from '@/api/resource/deviceType'
import type { OptionItem } from '@/types/api'

defineOptions({ name: 'CameraStreamManagementView' })

interface CameraForm {
  deviceId?: number
  streamKey: string
  sourceUrl: string
  enabledStatus: EnabledStatus
  version?: number
}

const rows = ref<CameraStream[]>([])
const sites = ref<OptionItem[]>([])
const cameraDevices = ref<Device[]>([])
const total = ref(0)
const loading = ref(false)
const dialogVisible = ref(false)
const saving = ref(false)
const checkingId = ref<number>()
const editing = ref<CameraStream>()
const formRef = ref<FormInstance>()

const query = reactive<CameraListParams>({
  siteId: undefined,
  enabledStatus: '',
  streamStatus: '',
  page: 1,
  size: 10,
})

const form = reactive<CameraForm>({
  deviceId: undefined,
  streamKey: '',
  sourceUrl: '',
  enabledStatus: 'ENABLED',
  version: undefined,
})

const sourceUrlPattern = /^(rtmp|rtsp|https?):\/\/\S+$/i
const rules: FormRules = {
  deviceId: [{ required: true, message: '请选择摄像头设备', trigger: 'change' }],
  streamKey: [
    { required: true, message: '请输入流标识', trigger: 'blur' },
    {
      pattern: /^[A-Za-z0-9_-]{1,64}$/,
      message: '仅支持 1-64 位字母、数字、下划线或短横线',
      trigger: 'blur',
    },
  ],
  sourceUrl: [
    {
      validator: (_rule, value: string, callback) => {
        const sourceUrl = value?.trim()
        if (editing.value && !sourceUrl) return callback()
        if (!sourceUrl) return callback(new Error('请输入视频源地址'))
        if (!sourceUrlPattern.test(sourceUrl)) {
          return callback(new Error('地址必须使用 RTMP、RTSP、HTTP 或 HTTPS 协议'))
        }
        callback()
      },
      trigger: 'blur',
    },
  ],
}

async function load() {
  loading.value = true
  try {
    const result = await cameraApi.list({ ...query })
    rows.value = result.records
    total.value = result.total
  } finally {
    loading.value = false
  }
}

async function loadOptions() {
  const [siteOptions, deviceTypes] = await Promise.all([siteApi.options(), deviceTypeApi.options()])
  sites.value = siteOptions
  const cameraType = deviceTypes.find(
    (item) => item.code.toUpperCase() === 'CAMERA' || item.name.includes('摄像'),
  )
  const deviceResult = await deviceApi.list({
    page: 1,
    size: 200,
    enabledStatus: 'ENABLED',
    ...(cameraType ? { deviceTypeId: cameraType.id } : {}),
  })
  cameraDevices.value = cameraType
    ? deviceResult.records
    : deviceResult.records.filter((item) => item.deviceTypeName.includes('摄像'))
}

function resetForm() {
  Object.assign(form, {
    deviceId: undefined,
    streamKey: '',
    sourceUrl: '',
    enabledStatus: 'ENABLED',
    version: undefined,
  } satisfies CameraForm)
}

function openCreate() {
  editing.value = undefined
  resetForm()
  dialogVisible.value = true
  void nextTick(() => formRef.value?.clearValidate())
}

async function openEdit(row: CameraStream) {
  const detail = await cameraApi.detail(row.id)
  editing.value = detail
  Object.assign(form, {
    deviceId: detail.deviceId,
    streamKey: detail.streamKey,
    sourceUrl: '',
    enabledStatus: detail.enabledStatus,
    version: detail.version,
  } satisfies CameraForm)
  dialogVisible.value = true
  void nextTick(() => formRef.value?.clearValidate())
}

async function save() {
  await formRef.value?.validate()
  if (!form.deviceId) return

  saving.value = true
  try {
    if (editing.value) {
      const payload: UpdateCameraRequest = {
        deviceId: form.deviceId,
        streamKey: form.streamKey.trim(),
        enabledStatus: form.enabledStatus,
        version: form.version ?? editing.value.version,
      }
      if (form.sourceUrl.trim()) payload.sourceUrl = form.sourceUrl.trim()
      await cameraApi.update(editing.value.id, payload)
    } else {
      await cameraApi.create({
        deviceId: form.deviceId,
        streamKey: form.streamKey.trim(),
        sourceUrl: form.sourceUrl.trim(),
        enabledStatus: form.enabledStatus,
      })
    }
    dialogVisible.value = false
    ElMessage.success(editing.value ? '摄像头配置已更新' : '摄像头配置已新增')
    await load()
  } finally {
    saving.value = false
  }
}

async function checkConnectivity(row: CameraStream) {
  checkingId.value = row.id
  try {
    const result = await cameraApi.check(row.id)
    if (result.streamStatus === 'ONLINE') ElMessage.success('视频流连通正常')
    else ElMessage.warning(result.lastError || '视频流当前不可用')
    await load()
  } finally {
    checkingId.value = undefined
  }
}

function search() {
  query.page = 1
  void load()
}

function resetQuery() {
  Object.assign(query, {
    siteId: undefined,
    enabledStatus: '',
    streamStatus: '',
    page: 1,
  })
  void load()
}

function formatDate(value?: string) {
  return value ? value.replace('T', ' ').slice(0, 19) : '未检测'
}

onMounted(() => Promise.all([load(), loadOptions()]))
</script>

<template>
  <div class="page camera-page">
    <PageHeader title="摄像头配置" description="维护摄像头视频源并检测 HLS 播放链路状态">
      <el-button
        v-permission="'safety:camera:create'"
        type="primary"
        :icon="Plus"
        @click="openCreate"
      >
        新增摄像头
      </el-button>
    </PageHeader>

    <div class="card search-card">
      <el-form inline>
        <el-form-item label="所属场地">
          <el-select v-model="query.siteId" clearable filterable style="width: 180px">
            <el-option v-for="site in sites" :key="site.id" :label="site.name" :value="site.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用状态">
          <el-select v-model="query.enabledStatus" clearable style="width: 120px">
            <el-option label="启用" value="ENABLED" />
            <el-option label="停用" value="DISABLED" />
          </el-select>
        </el-form-item>
        <el-form-item label="视频状态">
          <el-select v-model="query.streamStatus" clearable style="width: 120px">
            <el-option label="在线" value="ONLINE" />
            <el-option label="离线" value="OFFLINE" />
          </el-select>
        </el-form-item>
        <el-button v-permission="'safety:camera:list'" type="primary" @click="search">
          查询
        </el-button>
        <el-button v-permission="'safety:camera:list'" @click="resetQuery">重置</el-button>
      </el-form>
    </div>

    <div class="card table-card">
      <div class="table-actions">
        <b>摄像头视频流</b>
        <span class="muted">共 {{ total }} 条配置</span>
      </div>
      <el-table v-loading="loading" :data="rows">
        <el-table-column prop="deviceCode" label="设备编号" min-width="120" />
        <el-table-column prop="deviceName" label="摄像头名称" min-width="160" />
        <el-table-column prop="siteName" label="所属场地" min-width="160" />
        <el-table-column prop="streamKey" label="流标识" min-width="120" />
        <el-table-column
          prop="playbackUrl"
          label="HLS 播放路径"
          min-width="220"
          show-overflow-tooltip
        />
        <el-table-column label="启用状态" width="100">
          <template #default="scope"><StatusTag :status="scope.row.enabledStatus" /></template>
        </el-table-column>
        <el-table-column label="视频状态" width="100">
          <template #default="scope"><StatusTag :status="scope.row.streamStatus" /></template>
        </el-table-column>
        <el-table-column label="最近检测" min-width="168">
          <template #default="scope">{{ formatDate(scope.row.lastCheckedAt) }}</template>
        </el-table-column>
        <el-table-column prop="lastError" label="异常说明" min-width="180" show-overflow-tooltip>
          <template #default="scope">{{ scope.row.lastError || '—' }}</template>
        </el-table-column>
        <el-table-column label="操作" fixed="right" width="176">
          <template #default="scope">
            <el-button
              v-permission="'safety:camera:update'"
              link
              type="primary"
              @click="openEdit(scope.row)"
            >
              编辑
            </el-button>
            <el-button
              v-permission="'safety:camera:check'"
              link
              type="primary"
              :icon="RadioTower"
              :loading="checkingId === scope.row.id"
              @click="checkConnectivity(scope.row)"
            >
              检测
            </el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        v-model:current-page="query.page"
        v-model:page-size="query.size"
        :total="total"
        layout="total,sizes,prev,pager,next"
        class="camera-pagination"
        @change="load"
      />
    </div>

    <el-dialog
      v-model="dialogVisible"
      :title="editing ? '编辑摄像头配置' : '新增摄像头配置'"
      width="640px"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-form-item label="摄像头设备" prop="deviceId">
          <el-select v-model="form.deviceId" filterable class="full-width">
            <el-option
              v-for="device in cameraDevices"
              :key="device.id"
              :label="`${device.deviceName}（${device.siteName}）`"
              :value="device.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="流标识" prop="streamKey">
          <el-input v-model="form.streamKey" maxlength="64" placeholder="例如 test1" />
        </el-form-item>
        <el-form-item label="视频源地址" prop="sourceUrl">
          <el-input
            v-model="form.sourceUrl"
            type="textarea"
            :rows="3"
            :placeholder="
              editing
                ? '留空表示保留当前地址'
                : 'rtmp://host.docker.internal:1935/live/test1'
            "
          />
          <span v-if="editing" class="form-hint">出于安全考虑，系统不回显已保存的完整地址。</span>
        </el-form-item>
        <el-form-item label="启用状态">
          <el-radio-group v-model="form.enabledStatus">
            <el-radio value="ENABLED">启用</el-radio>
            <el-radio value="DISABLED">停用</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button
          v-permission="editing ? 'safety:camera:update' : 'safety:camera:create'"
          type="primary"
          :loading="saving"
          @click="save"
        >
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.camera-page {
  min-width: 0;
}

.camera-pagination {
  justify-content: flex-end;
  margin-top: 16px;
}

.form-hint {
  display: block;
  margin-top: 6px;
  color: var(--color-text-secondary);
  font-size: 12px;
  line-height: 1.5;
}

@media (max-width: 900px) {
  :deep(.page-heading) {
    gap: 16px;
  }

  :deep(.el-dialog) {
    width: calc(100vw - 32px) !important;
  }
}
</style>
