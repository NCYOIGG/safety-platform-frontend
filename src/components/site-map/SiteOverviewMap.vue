<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { MapPin, Navigation, Phone, UserRound } from 'lucide-vue-next'
import type { AMapInfoWindow, AMapMap, AMapMarker, AMapNamespace } from '@/types/amap'
import { hasAmapKey, loadAmap } from '@/utils/amapLoader'
import type { SiteMapPoint } from '@/utils/siteMap'

const props = defineProps<{
  points: SiteMapPoint[]
}>()

const mapContainer = ref<HTMLElement>()
const loading = ref(false)
const mapError = ref('')
const selectedPoint = ref<SiteMapPoint | null>(props.points[0] ?? null)

let amap: AMapNamespace | null = null
let map: AMapMap | null = null
let infoWindow: AMapInfoWindow | null = null
let destroyed = false
const markers = new Map<string, AMapMarker>()
const markerElements = new Map<string, HTMLElement>()

const selectedSite = computed(() => selectedPoint.value?.site ?? null)

function text(value?: string | number | null) {
  return value === undefined || value === null || value === '' ? '—' : String(value)
}

function projectPeriod() {
  if (!selectedSite.value) return '—'
  return `${text(selectedSite.value.startDate)} 至 ${text(selectedSite.value.plannedEndDate)}`
}

function createMarkerContent(point: SiteMapPoint) {
  const marker = document.createElement('button')
  marker.type = 'button'
  marker.className = `site-map-marker${point.isPrimary ? ' is-primary' : ''}`
  marker.title = `查看${point.label}`

  const pulse = document.createElement('span')
  pulse.className = 'site-map-marker__pulse'
  const core = document.createElement('span')
  core.className = 'site-map-marker__core'
  const label = document.createElement('span')
  label.className = 'site-map-marker__label'
  label.textContent = point.label

  marker.append(pulse, core, label)
  return marker
}

function appendInfoRow(container: HTMLElement, label: string, value?: string | number | null) {
  const row = document.createElement('div')
  row.className = 'site-map-popup__row'
  const name = document.createElement('span')
  name.textContent = label
  const content = document.createElement('strong')
  content.textContent = text(value)
  row.append(name, content)
  container.append(row)
}

function createInfoContent(point: SiteMapPoint) {
  const content = document.createElement('section')
  content.className = 'site-map-popup'

  const tag = document.createElement('span')
  tag.className = 'site-map-popup__tag'
  tag.textContent = point.isPrimary ? '项目中心' : '模拟定位'
  const title = document.createElement('h4')
  title.textContent = point.site.siteName
  const location = document.createElement('p')
  location.textContent = point.label

  content.append(tag, title, location)
  appendInfoRow(content, '场地地址', point.site.address)
  appendInfoRow(content, '项目负责人', point.site.managerName)
  appendInfoRow(content, '联系电话', point.site.managerPhone)
  return content
}

function selectPoint(point: SiteMapPoint, marker?: AMapMarker, moveMap = false) {
  selectedPoint.value = point
  for (const [id, element] of markerElements) {
    element.classList.toggle('is-selected', id === point.id)
  }

  if (!amap || !map) return
  const position: [number, number] = [point.longitude, point.latitude]
  if (moveMap) {
    map.setCenter(position)
    map.setZoom(15)
  }

  infoWindow?.close()
  infoWindow = new amap.InfoWindow({
    content: createInfoContent(point),
    anchor: 'bottom-center',
    offset: new amap.Pixel(0, -46),
    closeWhenClickMap: true,
  })
  infoWindow.open(map, marker?.getPosition() ?? position)
}

function renderMarkers() {
  if (!amap || !map) return

  infoWindow?.close()
  map.clearMap()
  markers.clear()
  markerElements.clear()

  const overlays = props.points.map((point) => {
    const content = createMarkerContent(point)
    const marker = new amap!.Marker({
      position: [point.longitude, point.latitude],
      content,
      anchor: 'bottom-center',
      title: point.label,
      cursor: 'pointer',
    })
    marker.on('click', () => selectPoint(point, marker))
    markers.set(point.id, marker)
    markerElements.set(point.id, content)
    return marker
  })

  if (overlays.length) {
    map.add(overlays)
    map.setFitView(overlays, false, [54, 54, 54, 54], 14)
    const current =
      props.points.find((point) => point.id === selectedPoint.value?.id) ?? props.points[0]
    if (current) {
      selectedPoint.value = current
      markerElements.get(current.id)?.classList.add('is-selected')
    }
  }
}

function focusPoint(point: SiteMapPoint) {
  selectPoint(point, markers.get(point.id), true)
}

async function initializeMap() {
  if (!hasAmapKey()) {
    mapError.value = '请在 .env.local 中配置 VITE_AMAP_KEY 后查看高德地图'
    return
  }

  loading.value = true
  mapError.value = ''
  try {
    amap = await loadAmap()
    if (destroyed || !mapContainer.value) return

    const first = props.points[0]
    map = new amap.Map(mapContainer.value, {
      center: first
        ? [first.longitude, first.latitude]
        : [113.947, 22.518],
      zoom: 13,
      viewMode: '2D',
      mapStyle: 'amap://styles/normal',
    })
    map.addControl(new amap.Scale())
    map.addControl(new amap.ToolBar({ position: { top: '72px', right: '18px' } }))
    renderMarkers()
  } catch (error) {
    mapError.value =
      error instanceof Error ? error.message : '高德地图加载失败，请检查 Key、域名白名单和网络'
  } finally {
    loading.value = false
  }
}

watch(
  () => props.points,
  (points) => {
    if (!selectedPoint.value && points[0]) selectedPoint.value = points[0]
    renderMarkers()
  },
  { deep: true },
)

onMounted(initializeMap)

onBeforeUnmount(() => {
  destroyed = true
  infoWindow?.close()
  map?.destroy()
  infoWindow = null
  map = null
  amap = null
})
</script>

<template>
  <section class="site-overview card">
    <header class="site-overview__header">
      <div>
        <span class="site-overview__eyebrow">SITE LOCATION</span>
        <h2>施工场地分布</h2>
        <p>地图中的多个定位用于项目展示，点击任意点均查看当前场地资料</p>
      </div>
      <div class="site-overview__legend">
        <span><i class="legend-dot is-primary" />项目中心</span>
        <span><i class="legend-dot" />模拟定位</span>
      </div>
    </header>

    <div class="site-overview__body">
      <div v-loading="loading" class="site-overview__map-wrap">
        <div ref="mapContainer" class="site-overview__map" />
        <div v-if="mapError" class="site-overview__empty">
          <MapPin :size="30" />
          <strong>地图暂未加载</strong>
          <span>{{ mapError }}</span>
        </div>
        <div v-if="!mapError" class="site-overview__badge">
          <span class="online-pulse" />
          {{ points.length }} 个定位点
        </div>
      </div>

      <aside v-if="selectedSite && selectedPoint" class="site-overview__details">
        <div class="detail-heading">
          <span>{{ selectedPoint.isPrimary ? '真实坐标' : '模拟坐标' }}</span>
          <strong>{{ selectedPoint.label }}</strong>
        </div>
        <h3>{{ selectedSite.siteName }}</h3>
        <p class="detail-code">{{ selectedSite.siteCode }}</p>

        <div class="detail-address">
          <MapPin :size="17" />
          <span>{{ selectedSite.address || '暂未维护场地地址' }}</span>
        </div>

        <dl>
          <div>
            <dt><UserRound :size="15" />项目负责人</dt>
            <dd>{{ text(selectedSite.managerName) }}</dd>
          </div>
          <div>
            <dt><Phone :size="15" />联系电话</dt>
            <dd>{{ text(selectedSite.managerPhone) }}</dd>
          </div>
          <div class="wide">
            <dt>项目周期</dt>
            <dd>{{ projectPeriod() }}</dd>
          </div>
          <div class="wide">
            <dt>经纬度</dt>
            <dd>{{ selectedPoint.longitude.toFixed(6) }}, {{ selectedPoint.latitude.toFixed(6) }}</dd>
          </div>
        </dl>

        <div class="point-list">
          <button
            v-for="point in points"
            :key="point.id"
            type="button"
            :class="{ active: point.id === selectedPoint.id }"
            @click="focusPoint(point)"
          >
            <Navigation :size="14" />
            <span>{{ point.label }}</span>
            <small>{{ point.isPrimary ? '中心' : '演示' }}</small>
          </button>
        </div>
      </aside>
    </div>
  </section>
</template>

<style>
.site-overview {
  overflow: hidden;
}

.site-overview__header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding: 20px 22px 18px;
  border-bottom: 1px solid var(--color-border);
}

.site-overview__eyebrow {
  display: block;
  margin-bottom: 5px;
  color: var(--color-primary);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1.5px;
}

.site-overview__header h2 {
  margin: 0;
  font-size: 18px;
}

.site-overview__header p {
  margin: 7px 0 0;
  color: var(--color-text-secondary);
  font-size: 13px;
}

.site-overview__legend {
  display: flex;
  gap: 16px;
  color: var(--color-text-secondary);
  font-size: 12px;
  white-space: nowrap;
}

.site-overview__legend span {
  display: flex;
  align-items: center;
  gap: 6px;
}

.legend-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #13c2c2;
  box-shadow: 0 0 0 4px rgba(19, 194, 194, 0.13);
}

.legend-dot.is-primary {
  background: #1677ff;
  box-shadow: 0 0 0 4px rgba(22, 119, 255, 0.13);
}

.site-overview__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 330px;
  min-height: 450px;
}

.site-overview__map-wrap {
  position: relative;
  min-height: 450px;
  overflow: hidden;
  background:
    radial-gradient(circle at 20% 20%, rgba(22, 119, 255, 0.09), transparent 32%),
    #edf4fb;
}

.site-overview__map {
  position: absolute;
  inset: 0;
}

.site-overview__empty {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 28px;
  color: var(--color-text-secondary);
  text-align: center;
  background:
    linear-gradient(rgba(244, 247, 251, 0.9), rgba(244, 247, 251, 0.95)),
    repeating-linear-gradient(45deg, #dbe8f5 0 1px, transparent 1px 24px);
}

.site-overview__empty strong {
  color: var(--color-text-primary);
}

.site-overview__empty span {
  max-width: 430px;
  font-size: 13px;
  line-height: 1.65;
}

.site-overview__badge {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid rgba(255, 255, 255, 0.75);
  border-radius: 18px;
  color: #28445f;
  font-size: 12px;
  font-weight: 600;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 6px 20px rgba(31, 64, 97, 0.13);
  backdrop-filter: blur(8px);
}

.online-pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 0 4px rgba(34, 197, 94, 0.14);
}

.site-overview__details {
  padding: 23px 22px;
  border-left: 1px solid var(--color-border);
  background: linear-gradient(180deg, #fff 0%, #f9fbfe 100%);
}

.detail-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.detail-heading > span {
  padding: 4px 8px;
  border-radius: 5px;
  color: #1677ff;
  font-size: 11px;
  background: #eaf3ff;
}

.detail-heading > strong {
  color: var(--color-text-secondary);
  font-size: 12px;
}

.site-overview__details h3 {
  margin: 19px 0 4px;
  font-size: 20px;
}

.detail-code {
  margin: 0 0 20px;
  color: var(--color-text-muted);
  font-size: 12px;
}

.detail-address {
  display: flex;
  gap: 9px;
  padding: 13px;
  border: 1px solid #dceafa;
  border-radius: 8px;
  color: #365775;
  font-size: 13px;
  line-height: 1.5;
  background: #f3f8fe;
}

.detail-address svg {
  flex: 0 0 auto;
  margin-top: 2px;
  color: #1677ff;
}

.site-overview__details dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px 12px;
  margin: 20px 0;
}

.site-overview__details dl > div.wide {
  grid-column: 1 / -1;
}

.site-overview__details dt {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 5px;
  color: var(--color-text-secondary);
  font-size: 11px;
}

.site-overview__details dd {
  margin: 0;
  color: #274059;
  font-size: 13px;
  font-weight: 600;
}

.point-list {
  display: grid;
  gap: 7px;
  padding-top: 16px;
  border-top: 1px solid var(--color-border);
}

.point-list button {
  display: grid;
  grid-template-columns: 18px 1fr auto;
  align-items: center;
  gap: 7px;
  width: 100%;
  padding: 9px 10px;
  border: 1px solid transparent;
  border-radius: 7px;
  color: #4b6075;
  text-align: left;
  background: transparent;
  cursor: pointer;
}

.point-list button:hover,
.point-list button.active {
  border-color: #cfe2fa;
  color: #1468c6;
  background: #f0f7ff;
}

.point-list button small {
  color: var(--color-text-muted);
}

.site-map-marker {
  position: relative;
  width: 42px;
  height: 54px;
  padding: 0;
  border: 0;
  color: #13aeb0;
  background: transparent;
  cursor: pointer;
  filter: drop-shadow(0 5px 6px rgba(12, 70, 106, 0.25));
}

.site-map-marker__pulse {
  position: absolute;
  left: 7px;
  bottom: 0;
  width: 28px;
  height: 12px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.23;
}

.site-map-marker__core {
  position: absolute;
  left: 8px;
  bottom: 10px;
  width: 26px;
  height: 34px;
  border: 4px solid #fff;
  border-radius: 17px 17px 17px 3px;
  background: currentColor;
  box-shadow: 0 3px 10px rgba(17, 67, 101, 0.28);
  transform: rotate(-45deg);
}

.site-map-marker__core::after {
  position: absolute;
  top: 7px;
  left: 7px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #fff;
  content: '';
}

.site-map-marker__label {
  position: absolute;
  bottom: 48px;
  left: 50%;
  padding: 4px 7px;
  border-radius: 4px;
  color: #27445f;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.95);
  box-shadow: 0 3px 9px rgba(26, 70, 104, 0.12);
  transform: translateX(-50%);
}

.site-map-marker.is-primary {
  color: #1677ff;
}

.site-map-marker.is-selected {
  z-index: 5;
  color: #f59e0b;
  transform: scale(1.13);
}

.site-map-popup {
  width: 250px;
  padding: 4px 2px;
  font-family: Inter, 'PingFang SC', 'Microsoft YaHei', sans-serif;
}

.site-map-popup__tag {
  display: inline-block;
  padding: 3px 7px;
  border-radius: 4px;
  color: #1677ff;
  font-size: 10px;
  background: #edf5ff;
}

.site-map-popup h4 {
  margin: 9px 0 3px;
  color: #17324d;
  font-size: 15px;
}

.site-map-popup > p {
  margin: 0 0 10px;
  color: #7b8da1;
  font-size: 11px;
}

.site-map-popup__row {
  display: grid;
  grid-template-columns: 62px 1fr;
  gap: 7px;
  padding: 5px 0;
  border-top: 1px solid #edf1f5;
  font-size: 11px;
}

.site-map-popup__row span {
  color: #8795a5;
}

.site-map-popup__row strong {
  color: #3a5269;
  font-weight: 600;
}

@media (max-width: 1100px) {
  .site-overview__body {
    grid-template-columns: 1fr;
  }

  .site-overview__details {
    border-top: 1px solid var(--color-border);
    border-left: 0;
  }

  .point-list {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 680px) {
  .site-overview__header {
    align-items: flex-start;
    flex-direction: column;
  }

  .site-overview__map-wrap {
    min-height: 360px;
  }

  .point-list {
    grid-template-columns: 1fr;
  }
}
</style>
