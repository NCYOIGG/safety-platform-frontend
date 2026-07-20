<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { LocateFixed, MapPinned, Search } from 'lucide-vue-next'
import type {
  AMapGeocoder,
  AMapMap,
  AMapMarker,
  AMapMarkerEvent,
  AMapMouseEvent,
  AMapNamespace,
} from '@/types/amap'
import { hasAmapKey, loadAmap } from '@/utils/amapLoader'
import { DEFAULT_SITE_COORDINATE, isValidCoordinate } from '@/utils/siteMap'

const props = defineProps<{
  active: boolean
  longitude?: number
  latitude?: number
  address?: string
}>()

const emit = defineEmits<{
  'update:longitude': [value: number]
  'update:latitude': [value: number]
  'update:address': [value: string]
}>()

const mapContainer = ref<HTMLElement>()
const loading = ref(false)
const locating = ref(false)
const mapError = ref('')

let amap: AMapNamespace | null = null
let map: AMapMap | null = null
let marker: AMapMarker | null = null
let geocoder: AMapGeocoder | null = null
let destroyed = false

function currentPosition(): [number, number] {
  return isValidCoordinate(props.longitude, props.latitude)
    ? [props.longitude as number, props.latitude as number]
    : [DEFAULT_SITE_COORDINATE.longitude, DEFAULT_SITE_COORDINATE.latitude]
}

function updateCoordinates(longitude: number, latitude: number) {
  emit('update:longitude', Number(longitude.toFixed(6)))
  emit('update:latitude', Number(latitude.toFixed(6)))
}

function reverseGeocode(longitude: number, latitude: number) {
  if (!geocoder) return
  geocoder.getAddress([longitude, latitude], (status, result) => {
    if (status !== 'complete' || typeof result === 'string') return
    const address = result.regeocode?.formattedAddress
    if (address) emit('update:address', address)
  })
}

function onMarkerDragEnd(event: AMapMarkerEvent) {
  const position = event.target.getPosition()
  const longitude = position.getLng()
  const latitude = position.getLat()
  updateCoordinates(longitude, latitude)
  reverseGeocode(longitude, latitude)
}

function ensureMarker(position: [number, number]) {
  if (!amap || !map) return
  if (!marker) {
    marker = new amap.Marker({
      position,
      draggable: true,
      cursor: 'move',
      anchor: 'bottom-center',
      title: '拖动调整施工场地位置',
    })
    marker.on('dragend', onMarkerDragEnd)
    map.add(marker)
  } else {
    marker.setPosition(position)
  }
}

function choosePosition(longitude: number, latitude: number, shouldReverse = true) {
  const position: [number, number] = [longitude, latitude]
  ensureMarker(position)
  map?.setCenter(position)
  map?.setZoom(16)
  updateCoordinates(longitude, latitude)
  if (shouldReverse) reverseGeocode(longitude, latitude)
}

function onMapClick(event: AMapMouseEvent) {
  choosePosition(event.lnglat.getLng(), event.lnglat.getLat())
}

function locateAddress() {
  const address = props.address?.trim()
  if (!address) {
    ElMessage.warning('请先填写场地地址')
    return
  }
  if (!geocoder) {
    ElMessage.warning('地图服务尚未加载完成')
    return
  }

  locating.value = true
  geocoder.getLocation(address, (status, result) => {
    locating.value = false
    if (status !== 'complete' || typeof result === 'string') {
      ElMessage.warning('未找到该地址，请补充更完整的省市区信息')
      return
    }
    const location = result.geocodes?.[0]?.location
    if (!location) {
      ElMessage.warning('未找到该地址，请在地图上直接选点')
      return
    }
    choosePosition(location.getLng(), location.getLat(), false)
  })
}

function centerCurrentPosition() {
  const position = currentPosition()
  map?.setCenter(position)
  map?.setZoom(16)
}

async function initializeMap() {
  if (map || loading.value || destroyed || !props.active) return
  if (!hasAmapKey()) {
    mapError.value = '请配置 VITE_AMAP_KEY 后使用地图选点'
    return
  }

  loading.value = true
  mapError.value = ''
  try {
    amap = await loadAmap()
    await nextTick()
    if (destroyed || !mapContainer.value) return

    const position = currentPosition()
    map = new amap.Map(mapContainer.value, {
      center: position,
      zoom: isValidCoordinate(props.longitude, props.latitude) ? 16 : 12,
      viewMode: '2D',
    })
    map.addControl(new amap.Scale())
    map.addControl(new amap.ToolBar({ position: { top: '58px', right: '16px' } }))
    map.on('click', onMapClick)
    geocoder = new amap.Geocoder({ radius: 1000 })
    if (isValidCoordinate(props.longitude, props.latitude)) ensureMarker(position)
  } catch (error) {
    mapError.value =
      error instanceof Error ? error.message : '高德地图加载失败，请检查 Key 和域名白名单'
  } finally {
    loading.value = false
  }
}

watch(
  () => props.active,
  async (active) => {
    if (!active) return
    await nextTick()
    if (!map) {
      await initializeMap()
    } else {
      map.resize()
      const position = currentPosition()
      if (isValidCoordinate(props.longitude, props.latitude)) ensureMarker(position)
      map.setCenter(position)
    }
  },
)

watch(
  () => [props.longitude, props.latitude] as const,
  ([longitude, latitude]) => {
    if (!map || !isValidCoordinate(longitude, latitude)) return
    ensureMarker([longitude as number, latitude as number])
  },
)

onMounted(initializeMap)

onBeforeUnmount(() => {
  destroyed = true
  map?.off('click', onMapClick)
  map?.destroy()
  map = null
  marker = null
  geocoder = null
  amap = null
})
</script>

<template>
  <section class="site-location-picker">
    <div class="site-location-picker__toolbar">
      <div>
        <MapPinned :size="18" />
        <span>点击地图或拖动标记选择场地位置</span>
      </div>
      <div class="site-location-picker__actions">
        <el-button size="small" :loading="locating" @click="locateAddress">
          <Search :size="14" />
          按地址定位
        </el-button>
        <el-button size="small" @click="centerCurrentPosition">
          <LocateFixed :size="14" />
          回到当前点
        </el-button>
      </div>
    </div>

    <div v-loading="loading" class="site-location-picker__stage">
      <div ref="mapContainer" class="site-location-picker__map" />
      <div v-if="mapError" class="site-location-picker__error">
        <MapPinned :size="26" />
        <strong>地图选点暂不可用</strong>
        <span>{{ mapError }}</span>
      </div>
      <div v-if="!mapError && isValidCoordinate(longitude, latitude)" class="coordinate-badge">
        经度 {{ longitude?.toFixed(6) }} · 纬度 {{ latitude?.toFixed(6) }}
      </div>
    </div>
  </section>
</template>

<style scoped>
.site-location-picker {
  overflow: hidden;
  border: 1px solid #dce5ef;
  border-radius: 8px;
  background: #f7fafd;
}

.site-location-picker__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 48px;
  padding: 8px 12px;
  border-bottom: 1px solid #e4eaf1;
  background: #fff;
}

.site-location-picker__toolbar > div,
.site-location-picker__actions {
  display: flex;
  align-items: center;
  gap: 7px;
}

.site-location-picker__toolbar > div:first-child {
  color: #50677e;
  font-size: 12px;
}

.site-location-picker__toolbar > div:first-child svg {
  color: #1677ff;
}

.site-location-picker__stage {
  position: relative;
  height: 320px;
  background: #edf3f8;
}

.site-location-picker__map {
  position: absolute;
  inset: 0;
}

.site-location-picker__error {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  color: #6d7f91;
  font-size: 12px;
  background:
    linear-gradient(rgba(247, 250, 253, 0.92), rgba(247, 250, 253, 0.96)),
    repeating-linear-gradient(135deg, #dce8f2 0 1px, transparent 1px 22px);
}

.site-location-picker__error strong {
  color: #314a62;
  font-size: 14px;
}

.coordinate-badge {
  position: absolute;
  bottom: 13px;
  left: 50%;
  z-index: 2;
  padding: 7px 11px;
  border-radius: 16px;
  color: #27445f;
  font-size: 11px;
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 4px 16px rgba(30, 67, 100, 0.16);
  transform: translateX(-50%);
}

@media (max-width: 680px) {
  .site-location-picker__toolbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .site-location-picker__stage {
    height: 280px;
  }
}
</style>
