<script setup lang="ts">
import { nextTick, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Copy, Plus, RadioTower } from 'lucide-vue-next'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import {
  cameraApi,
  type CameraListParams,
  type CameraSourceMode,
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
  sourceMode: CameraSourceMode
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
const publishServerUrl = ref('')
const mediaConfigLoading = ref(false)
const mediaConfigError = ref('')

const sourceModeOptions = [
  { label: 'OBS 推流', value: 'MANAGED_RTMP' },
  { label: '自定义视频源', value: 'CUSTOM' },
] satisfies Array<{ label: string; value: CameraSourceMode }>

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
  sourceMode: 'MANAGED_RTMP',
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
        if (form.sourceMode !== 'CUSTOM') return callback()
        const sourceUrl = value?.trim()
        if (editing.value?.sourceMode === 'CUSTOM' && !sourceUrl) return callback()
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

function isUsablePublishServerUrl(value: string) {
  const trimmed = value.trim()
  if (!/^rtmps?:\/\//i.test(trimmed)) return false
  try {
    const hostname = new URL(trimmed).hostname.toLowerCase()
    return hostname !== 'nginx-rtmp' && hostname !== 'host.docker.internal'
  } catch {
    return false
  }
}

async function loadMediaConfig() {
  mediaConfigLoading.value = true
  mediaConfigError.value = ''
  try {
    const result = await cameraApi.mediaConfig()
    if (!isUsablePublishServerUrl(result.publishServerUrl)) {
      throw new Error('invalid public RTMP address')
    }
    publishServerUrl.value = result.publishServerUrl.trim()
  } catch {
    publishServerUrl.value = ''
    mediaConfigError.value = 'OBS 服务器地址加载失败，摄像头列表仍可使用；请稍后重试或联系管理员。'
  } finally {
    mediaConfigLoading.value = false
  }
}

function resetForm() {
  Object.assign(form, {
    deviceId: undefined,
    streamKey: '',
    sourceMode: 'MANAGED_RTMP',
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
    sourceMode: detail.sourceMode,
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

  const streamKey = form.streamKey.trim()
  if (
    editing.value?.sourceMode === 'MANAGED_RTMP' &&
    form.sourceMode === 'MANAGED_RTMP' &&
    streamKey !== editing.value.streamKey
  ) {
    try {
      await ElMessageBox.confirm(
        '修改托管流标识后，需要同步更新 OBS 串流密钥；当前直播和 AI 抽帧会短暂中断。确定保存吗？',
        '修改串流密钥',
        {
          type: 'warning',
          confirmButtonText: '确认修改',
          cancelButtonText: '取消',
        },
      )
    } catch {
      return
    }
  }

  saving.value = true
  try {
    if (editing.value) {
      const payload: UpdateCameraRequest = {
        deviceId: form.deviceId,
        streamKey,
        sourceMode: form.sourceMode,
        enabledStatus: form.enabledStatus,
        version: form.version ?? editing.value.version,
      }
      if (form.sourceMode === 'CUSTOM' && form.sourceUrl.trim()) {
        payload.sourceUrl = form.sourceUrl.trim()
      }
      await cameraApi.update(editing.value.id, payload)
    } else {
      const payload = {
        deviceId: form.deviceId,
        streamKey,
        sourceMode: form.sourceMode,
        enabledStatus: form.enabledStatus,
        ...(form.sourceMode === 'CUSTOM' ? { sourceUrl: form.sourceUrl.trim() } : {}),
      }
      await cameraApi.create(payload)
    }
    dialogVisible.value = false
    ElMessage.success(editing.value ? '摄像头配置已更新' : '摄像头配置已新增')
    await load()
  } finally {
    saving.value = false
  }
}

async function copyValue(value: string, label: string) {
  if (!value) return
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
    await navigator.clipboard.writeText(value)
  } catch {
    const input = document.createElement('textarea')
    input.value = value
    input.style.position = 'fixed'
    input.style.opacity = '0'
    document.body.appendChild(input)
    input.select()
    const copied = document.execCommand('copy')
    input.remove()
    if (!copied) {
      ElMessage.warning(`${label}复制失败，请手动选择复制`)
      return
    }
  }
  ElMessage.success(`${label}已复制`)
}

function sourceModeLabel(mode?: CameraSourceMode) {
  return mode === 'MANAGED_RTMP' ? 'OBS 推流' : '自定义源'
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

onMounted(() => {
  void load()
  void loadOptions()
  void loadMediaConfig()
})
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
        <el-table-column label="接入方式" width="116">
          <template #default="scope">
            <el-tag :type="scope.row.sourceMode === 'MANAGED_RTMP' ? 'primary' : 'info'" effect="light">
              {{ sourceModeLabel(scope.row.sourceMode) }}
            </el-tag>
          </template>
        </el-table-column>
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
      width="680px"
      destroy-on-close
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="104px">
        <el-form-item label="摄像头设备" prop="deviceId">
          <el-select
            v-model="form.deviceId"
            data-testid="camera-device-select"
            filterable
            class="full-width"
          >
            <el-option
              v-for="device in cameraDevices"
              :key="device.id"
              :label="`${device.deviceName}（${device.siteName}）`"
              :value="device.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="接入方式">
          <el-segmented
            v-model="form.sourceMode"
            data-testid="camera-source-mode"
            :options="sourceModeOptions"
            class="source-mode-control"
          />
        </el-form-item>
        <el-form-item label="流标识" prop="streamKey">
          <el-input
            v-model="form.streamKey"
            data-testid="camera-stream-key"
            maxlength="64"
            placeholder="例如 test1"
          />
        </el-form-item>
        <template v-if="form.sourceMode === 'MANAGED_RTMP'">
          <el-form-item v-if="mediaConfigError" label="OBS 参数">
            <el-alert
              :title="mediaConfigError"
              type="warning"
              :closable="false"
              show-icon
              class="media-config-alert"
            />
          </el-form-item>
          <el-form-item label="OBS 服务器">
            <el-input
              :model-value="publishServerUrl"
              readonly
              :placeholder="mediaConfigLoading ? '正在加载服务器地址' : '服务器地址暂不可用'"
            >
              <template #append>
                <el-tooltip content="复制 OBS 服务器" placement="top">
                  <span class="copy-button-wrap">
                    <el-button
                      :icon="Copy"
                      aria-label="复制 OBS 服务器"
                      :disabled="!publishServerUrl || mediaConfigLoading"
                      @click="copyValue(publishServerUrl, 'OBS 服务器')"
                    />
                  </span>
                </el-tooltip>
              </template>
            </el-input>
          </el-form-item>
          <el-form-item label="串流密钥">
            <el-input :model-value="form.streamKey.trim()" readonly placeholder="请先填写流标识">
              <template #append>
                <el-tooltip content="复制串流密钥" placement="top">
                  <span class="copy-button-wrap">
                    <el-button
                      :icon="Copy"
                      aria-label="复制串流密钥"
                      :disabled="!form.streamKey.trim()"
                      @click="copyValue(form.streamKey.trim(), '串流密钥')"
                    />
                  </span>
                </el-tooltip>
              </template>
            </el-input>
            <span class="form-hint">在 OBS 中分别填写服务器地址和串流密钥。</span>
          </el-form-item>
        </template>
        <el-form-item v-else label="视频源地址" prop="sourceUrl">
          <el-input
            v-model="form.sourceUrl"
            data-testid="camera-source-url"
            type="textarea"
            :rows="3"
            :placeholder="
              editing?.sourceMode === 'CUSTOM'
                ? '留空表示保留当前地址'
                : '例如 rtsp://user:password@192.168.1.20/live'
            "
          />
          <span v-if="editing?.sourceMode === 'CUSTOM'" class="form-hint">
            出于安全考虑，系统不回显已保存的完整地址；留空将保留原地址。
          </span>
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

.source-mode-control {
  width: 288px;
}

.media-config-alert {
  width: 100%;
}

.copy-button-wrap {
  display: inline-flex;
}

.copy-button-wrap :deep(.el-button) {
  width: 40px;
  min-width: 40px;
  padding: 0;
}

@media (max-width: 900px) {
  :deep(.page-heading) {
    gap: 16px;
  }

  :deep(.el-dialog) {
    width: calc(100vw - 32px) !important;
  }

  .source-mode-control {
    width: 100%;
  }
}
</style>
