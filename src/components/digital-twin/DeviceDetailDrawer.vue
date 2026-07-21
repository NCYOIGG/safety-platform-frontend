<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Clock3, Database, MapPin, Radio, TriangleAlert } from 'lucide-vue-next'
import { deviceMonitoringApi } from '@/api/deviceMonitoring'
import { environmentApi } from '@/api/environment'
import { cameraApi, type CameraStream } from '@/api/safety/camera'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import type { EnvironmentMeasurement, SprinklerDevice } from '@/types/environment'
import type { DeviceRealtime } from '@/types/deviceMonitoring'
import type { SceneObject } from '@/types/digitalTwin'

const props = defineProps<{ modelValue: boolean; object?: SceneObject }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
const router = useRouter()
const loading = ref(false)
const realtime = ref<DeviceRealtime>()
const environment = ref<EnvironmentMeasurement>()
const sprinkler = ref<SprinklerDevice>()
const camera = ref<CameraStream>()
const loadError = ref('')

const device = computed(() => props.object?.device)
const typeCode = computed(() => device.value?.deviceTypeCode || '')
const genericTypes = new Set(['TOWER_CRANE', 'CONSTRUCTION_LIFT', 'HIGH_FORMWORK', 'DEEP_PIT'])

const routeByType: Record<string, string> = {
  TOWER_CRANE: '/monitoring/tower-cranes',
  CONSTRUCTION_LIFT: '/monitoring/construction-lifts',
  HIGH_FORMWORK: '/monitoring/high-formwork',
  DEEP_PIT: '/monitoring/deep-pits',
  ENVIRONMENT: '/environment/monitoring',
  SPRINKLER: '/environment/sprinklers',
  CAMERA: '/video/monitor',
}

const dataRows = computed(() => {
  if (realtime.value?.latestTelemetry?.payload) return Object.entries(realtime.value.latestTelemetry.payload)
  if (environment.value) return [
    ['PM2.5', `${environment.value.pm25} μg/m³`],
    ['PM10', `${environment.value.pm10} μg/m³`],
    ['噪声', `${environment.value.noise} dB`],
    ['温度', `${environment.value.temperature} ℃`],
    ['湿度', `${environment.value.humidity} %`],
  ]
  if (sprinkler.value) return [
    ['运行状态', sprinkler.value.status],
    ['自动联动', sprinkler.value.autoEnabled ? '已开启' : '未开启'],
  ]
  if (camera.value) return [
    ['流标识', camera.value.streamKey],
    ['视频状态', camera.value.streamStatus],
    ['启用状态', camera.value.enabledStatus],
  ]
  return []
})

const source = computed(() =>
  realtime.value?.latestTelemetry?.source || environment.value?.source || (camera.value ? 'VIDEO_STREAM' : '--'),
)

const dataTime = computed(() =>
  realtime.value?.lastDataAt || realtime.value?.latestTelemetry?.receivedAt || environment.value?.collectedAt
    || camera.value?.lastCheckedAt || device.value?.lastDataAt,
)

function time(value?: string) {
  return value ? value.replace('T', ' ').slice(0, 19) : '--'
}

function display(value: unknown) {
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : value.toFixed(2)
  if (typeof value === 'boolean') return value ? '是' : '否'
  return value == null ? '--' : String(value)
}

async function load() {
  realtime.value = undefined
  environment.value = undefined
  sprinkler.value = undefined
  camera.value = undefined
  loadError.value = ''
  if (!props.modelValue || !device.value) return
  loading.value = true
  try {
    if (genericTypes.has(typeCode.value)) {
      realtime.value = await deviceMonitoringApi.realtime(device.value.id)
    } else if (typeCode.value === 'ENVIRONMENT') {
      environment.value = (await environmentApi.realtime(device.value.siteId)).measurement || undefined
    } else if (typeCode.value === 'SPRINKLER') {
      sprinkler.value = (await environmentApi.sprinklers(device.value.siteId))
        .find((item) => item.deviceId === device.value?.id)
    } else if (typeCode.value === 'CAMERA') {
      camera.value = (await cameraApi.list({ siteId: device.value.siteId, page: 1, size: 100 }))
        .records.find((item) => item.deviceId === device.value?.id)
    }
  } catch {
    loadError.value = '暂时无法读取该设备的业务数据，请稍后重试。'
  } finally {
    loading.value = false
  }
}

function openManagement() {
  const path = routeByType[typeCode.value]
  if (path) {
    emit('update:modelValue', false)
    void router.push(path)
  }
}

watch(() => [props.modelValue, props.object?.objectKey], load, { immediate: true })
</script>

<template>
  <el-drawer
    :model-value="modelValue"
    size="520px"
    :title="device?.deviceName || object?.displayName || '对象详情'"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="object" v-loading="loading" class="device-detail">
      <section class="identity-card">
        <span class="identity-icon" :style="{ backgroundColor: `${object.modelAsset.previewColor}18`, color: object.modelAsset.previewColor }">
          <Radio :size="23" />
        </span>
        <div>
          <strong>{{ device?.deviceName || object.displayName }}</strong>
          <small>{{ device?.deviceCode || object.modelAsset.assetName }}</small>
        </div>
        <StatusTag v-if="device" :status="device.onlineStatus" />
      </section>

      <el-alert
        v-if="device && !device.lastHeartbeatAt && !device.lastDataAt"
        title="当前只有设备台账，尚无心跳或实时采集数据"
        type="info"
        :closable="false"
        show-icon
      />
      <el-alert v-if="loadError" :title="loadError" type="warning" :closable="false" show-icon />

      <section class="meta-grid">
        <div><MapPin :size="16" /><span>安装位置</span><strong>{{ device?.installLocation || '未登记' }}</strong></div>
        <div><Clock3 :size="16" /><span>最近数据</span><strong>{{ time(dataTime) }}</strong></div>
        <div><Database :size="16" /><span>数据来源</span><strong>{{ source }}</strong></div>
        <div><TriangleAlert :size="16" /><span>数据说明</span><strong>{{ source === 'HARDWARE_MATERIAL' ? '演示素材' : source === '--' ? '暂无数据' : '业务数据' }}</strong></div>
      </section>

      <section class="data-card">
        <header><strong>最新运行参数</strong><span>{{ dataRows.length }} 项</span></header>
        <dl v-if="dataRows.length">
          <div v-for="row in dataRows" :key="row[0]">
            <dt>{{ row[0] }}</dt><dd>{{ display(row[1]) }}</dd>
          </div>
        </dl>
        <el-empty v-else :image-size="72" description="当前设备暂无可展示的数据" />
      </section>

      <el-button v-if="routeByType[typeCode]" type="primary" class="management-button" @click="openManagement">
        进入完整管理页面 <ArrowRight :size="16" />
      </el-button>
    </div>
  </el-drawer>
</template>

<style scoped>
.device-detail { display: grid; gap: 16px; }
.identity-card { display: grid; grid-template-columns: 48px 1fr auto; align-items: center; gap: 12px; padding: 15px; border: 1px solid var(--color-border); border-radius: 9px; background: #f8fafc; }
.identity-icon { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 9px; }
.identity-card strong,.identity-card small { display: block; }
.identity-card small { margin-top: 4px; color: var(--color-text-secondary); font-size: 12px; }
.meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.meta-grid > div { display: grid; grid-template-columns: 20px 1fr; gap: 4px 7px; padding: 12px; border: 1px solid var(--color-border); border-radius: 8px; }
.meta-grid svg { grid-row: 1 / 3; color: var(--color-primary); }
.meta-grid span { color: var(--color-text-secondary); font-size: 11px; }
.meta-grid strong { font-size: 12px; font-weight: 600; }
.data-card { overflow: hidden; border: 1px solid var(--color-border); border-radius: 9px; }
.data-card header { min-height: 52px; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; border-bottom: 1px solid var(--color-border); }
.data-card header span { color: var(--color-text-secondary); font-size: 12px; }
.data-card dl { margin: 0; }
.data-card dl > div { min-height: 44px; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; border-top: 1px solid #edf1f6; }
.data-card dl > div:first-child { border-top: 0; }
.data-card dt { color: var(--color-text-secondary); font-size: 12px; }
.data-card dd { margin: 0; font-size: 13px; font-weight: 600; }
.management-button { width: 100%; }
</style>
