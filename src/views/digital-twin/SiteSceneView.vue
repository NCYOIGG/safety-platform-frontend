<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  BoxSelect,
  Camera,
  CircleDot,
  Download,
  Eye,
  Focus,
  History,
  Layers3,
  Lock,
  Maximize2,
  MousePointer2,
  Move3D,
  PencilRuler,
  Redo2,
  Rotate3D,
  Save,
  Scaling,
  Send,
  Trash2,
  Undo2,
  Unlock,
} from 'lucide-vue-next'
import { digitalTwinApi } from '@/api/digitalTwin'
import { deviceApi, type Device } from '@/api/resource/device'
import { deviceTypeApi } from '@/api/resource/deviceType'
import { siteApi } from '@/api/resource/site'
import DeviceDetailDrawer from '@/components/digital-twin/DeviceDetailDrawer.vue'
import SiteSceneCanvas from '@/components/digital-twin/SiteSceneCanvas.vue'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import { useAuthStore } from '@/stores/auth'
import type { OptionItem } from '@/types/api'
import type {
  SceneDevice,
  SceneModelAsset,
  SceneObject,
  SceneObjectInput,
  SceneRevision,
  SceneTransform,
  SceneTransformMode,
  SiteScene,
} from '@/types/digitalTwin'

const auth = useAuthStore()
const sites = ref<OptionItem[]>([])
const deviceTypes = ref<OptionItem[]>([])
const devices = ref<Device[]>([])
const assets = ref<SceneModelAsset[]>([])
const scene = ref<SiteScene>()
const siteId = ref<number>()
const workingObjects = ref<SceneObject[]>([])
const selectedKey = ref<string>()
const editing = ref(false)
const dirty = ref(false)
const loading = ref(false)
const saving = ref(false)
const transformMode = ref<SceneTransformMode>('translate')
const deviceDrawerOpen = ref(false)
const revisionDrawerOpen = ref(false)
const revisions = ref<SceneRevision[]>([])
const canvas = ref<InstanceType<typeof SiteSceneCanvas>>()
const historyStack = ref<string[]>([])
const historyIndex = ref(-1)

const canEdit = computed(() => auth.hasPermission('twin:scene:edit'))
const canPublish = computed(() => auth.hasPermission('twin:scene:publish'))
const canExport = computed(() => auth.hasPermission('twin:scene:export'))
const selectedObject = computed(() => workingObjects.value.find((item) => item.objectKey === selectedKey.value))
const typeCodeById = computed(() => new Map(deviceTypes.value.map((item) => [item.id, item.code])))
const placedDeviceIds = computed(() => new Set(workingObjects.value.map((item) => item.deviceId).filter(Boolean)))
const unplacedDevices = computed(() => devices.value.filter((item) => !placedDeviceIds.value.has(item.id)))
const contextAssets = computed(() => assets.value.filter((item) => item.objectType === 'CONTEXT'))
const deviceObjects = computed(() => workingObjects.value.filter((item) => item.objectType === 'DEVICE'))
const liveCount = computed(() => deviceObjects.value.filter((item) => hasLiveData(item) && item.device?.onlineStatus === 'ONLINE').length)
const mockCount = computed(() => deviceObjects.value.filter((item) => !hasLiveData(item) && item.config?.mockData).length)
const noDataCount = computed(() => deviceObjects.value.filter((item) => !hasLiveData(item) && !item.config?.mockData).length)

function cloneObjects(value: SceneObject[]) {
  return structuredClone(value)
}

function currentPublishedObjects(value: SiteScene) {
  return value.publishedObjects.length ? value.publishedObjects : value.draftObjects
}

function initializeWorkingObjects(value: SiteScene) {
  workingObjects.value = cloneObjects(editing.value ? value.draftObjects : currentPublishedObjects(value))
  selectedKey.value = undefined
  dirty.value = false
  resetHistory()
}

async function loadDevices(site: number) {
  const first = await deviceApi.list({ siteId: site, page: 1, size: 100 })
  const rows = [...first.records]
  for (let page = 2; rows.length < first.total; page += 1) {
    const next = await deviceApi.list({ siteId: site, page, size: 100 })
    rows.push(...next.records)
    if (!next.records.length) break
  }
  devices.value = rows
}

async function loadScene() {
  if (!siteId.value) return
  loading.value = true
  try {
    const [sceneResult] = await Promise.all([
      digitalTwinApi.sceneForSite(siteId.value),
      loadDevices(siteId.value),
    ])
    scene.value = sceneResult
    initializeWorkingObjects(sceneResult)
  } finally {
    loading.value = false
  }
}

async function initialize() {
  loading.value = true
  try {
    const [siteOptions, typeOptions, modelAssets] = await Promise.all([
      siteApi.options(),
      deviceTypeApi.options(),
      digitalTwinApi.assets(),
    ])
    sites.value = siteOptions
    deviceTypes.value = typeOptions
    assets.value = modelAssets
    siteId.value = siteOptions[0]?.id
    await loadScene()
  } finally {
    loading.value = false
  }
}

function enterEdit() {
  if (!scene.value || !canEdit.value) return
  editing.value = true
  initializeWorkingObjects(scene.value)
}

async function exitEdit() {
  if (dirty.value) {
    await ElMessageBox.confirm('当前草稿尚未保存，确定退出编辑模式吗？', '未保存修改', {
      type: 'warning', confirmButtonText: '放弃修改', cancelButtonText: '继续编辑',
    })
  }
  editing.value = false
  if (scene.value) initializeWorkingObjects(scene.value)
}

function startDeviceDrag(event: DragEvent, device: Device) {
  event.dataTransfer?.setData('application/x-buildsafe-device', String(device.id))
}

function startAssetDrag(event: DragEvent, asset: SceneModelAsset) {
  event.dataTransfer?.setData('application/x-buildsafe-scene-asset', String(asset.id))
}

function sceneDevice(device: Device, typeCode: string): SceneDevice {
  return {
    id: device.id,
    deviceCode: device.deviceCode,
    deviceName: device.deviceName,
    siteId: device.siteId,
    deviceTypeCode: typeCode,
    deviceTypeName: device.deviceTypeName,
    installLocation: device.installLocation,
    enabledStatus: device.enabledStatus,
    onlineStatus: device.onlineStatus,
    lastOnlineTime: device.lastOnlineTime,
  }
}

function addDevice(deviceId: number, positionX: number, positionZ: number) {
  const device = devices.value.find((item) => item.id === deviceId)
  if (!device) return
  const typeCode = typeCodeById.value.get(device.deviceTypeId)
  const asset = assets.value.find((item) => item.deviceTypeCode === typeCode)
  if (!typeCode || !asset) {
    ElMessage.warning('该设备类型尚未配置三维模型。')
    return
  }
  const object = createObject(asset, device.deviceName, positionX, positionZ)
  object.deviceId = device.id
  object.device = sceneDevice(device, typeCode)
  object.layerCode = 'DEVICE'
  workingObjects.value.push(object)
  selectedKey.value = object.objectKey
  markChanged()
}

function addAsset(assetId: number, positionX: number, positionZ: number) {
  const asset = assets.value.find((item) => item.id === assetId)
  if (!asset) return
  const sameTypeCount = workingObjects.value.filter((item) => item.modelAsset.id === asset.id).length
  const object = createObject(asset, `${asset.assetName}${sameTypeCount + 1}`, positionX, positionZ)
  object.layerCode = 'CONTEXT'
  workingObjects.value.push(object)
  selectedKey.value = object.objectKey
  markChanged()
}

function createObject(asset: SceneModelAsset, name: string, x: number, z: number): SceneObject {
  return {
    objectKey: crypto.randomUUID(),
    objectType: asset.objectType,
    modelAsset: asset,
    displayName: name,
    positionX: round(x), positionY: 0, positionZ: round(z),
    rotationX: 0, rotationY: 0, rotationZ: 0,
    scaleX: asset.defaultScaleX, scaleY: asset.defaultScaleY, scaleZ: asset.defaultScaleZ,
    layerCode: asset.objectType === 'DEVICE' ? 'DEVICE' : 'CONTEXT',
    visible: true, locked: false, config: {},
  }
}

function applyTransform(objectKey: string, value: SceneTransform) {
  const index = workingObjects.value.findIndex((item) => item.objectKey === objectKey)
  if (index < 0) return
  workingObjects.value[index] = { ...workingObjects.value[index]!, ...value }
  markChanged()
}

function handleSelect(objectKey?: string) {
  selectedKey.value = objectKey
  if (!editing.value && selectedObject.value?.device) deviceDrawerOpen.value = true
}

function removeSelected() {
  if (!selectedKey.value) return
  workingObjects.value = workingObjects.value.filter((item) => item.objectKey !== selectedKey.value)
  selectedKey.value = undefined
  markChanged()
}

function duplicateSelected() {
  const source = selectedObject.value
  if (!source || source.objectType === 'DEVICE') return
  const copy = cloneObjects([source])[0]!
  copy.id = undefined
  copy.objectKey = crypto.randomUUID()
  copy.displayName = `${source.displayName}副本`
  copy.positionX += 5
  copy.positionZ += 5
  workingObjects.value.push(copy)
  selectedKey.value = copy.objectKey
  markChanged()
}

function markChanged() {
  dirty.value = true
  commitHistory()
}

function resetHistory() {
  historyStack.value = [JSON.stringify(workingObjects.value)]
  historyIndex.value = 0
}

function commitHistory() {
  const snapshot = JSON.stringify(workingObjects.value)
  if (historyStack.value[historyIndex.value] === snapshot) return
  historyStack.value = historyStack.value.slice(0, historyIndex.value + 1)
  historyStack.value.push(snapshot)
  if (historyStack.value.length > 30) historyStack.value.shift()
  historyIndex.value = historyStack.value.length - 1
}

function undo() {
  if (historyIndex.value <= 0) return
  historyIndex.value -= 1
  workingObjects.value = JSON.parse(historyStack.value[historyIndex.value]!) as SceneObject[]
  selectedKey.value = undefined
  dirty.value = true
}

function redo() {
  if (historyIndex.value >= historyStack.value.length - 1) return
  historyIndex.value += 1
  workingObjects.value = JSON.parse(historyStack.value[historyIndex.value]!) as SceneObject[]
  selectedKey.value = undefined
  dirty.value = true
}

function toInput(object: SceneObject): SceneObjectInput {
  return {
    objectKey: object.objectKey, objectType: object.objectType, deviceId: object.deviceId,
    modelAssetId: object.modelAsset.id, displayName: object.displayName,
    positionX: object.positionX, positionY: object.positionY, positionZ: object.positionZ,
    rotationX: object.rotationX, rotationY: object.rotationY, rotationZ: object.rotationZ,
    scaleX: object.scaleX, scaleY: object.scaleY, scaleZ: object.scaleZ,
    layerCode: object.layerCode, visible: object.visible, locked: object.locked,
    config: object.config,
  }
}

async function saveDraft() {
  if (!scene.value) return undefined
  saving.value = true
  try {
    let current = await digitalTwinApi.updateSettings(scene.value.id, {
      sceneName: scene.value.sceneName,
      widthM: scene.value.widthM,
      depthM: scene.value.depthM,
      originLongitude: scene.value.originLongitude,
      originLatitude: scene.value.originLatitude,
      northOffsetDeg: scene.value.northOffsetDeg,
      groundImageUrl: scene.value.groundImageUrl,
      expectedVersion: scene.value.version,
    })
    current = await digitalTwinApi.replaceObjects(current.id, current.version, workingObjects.value.map(toInput))
    scene.value = current
    workingObjects.value = cloneObjects(current.draftObjects)
    dirty.value = false
    resetHistory()
    ElMessage.success('三维现场草稿已保存。')
    return current
  } finally {
    saving.value = false
  }
}

async function publishScene() {
  let current = dirty.value ? await saveDraft() : scene.value
  if (!current) return
  const result = await ElMessageBox.prompt('填写本次发布说明，方便后续查看和回滚。', '发布三维现场', {
    confirmButtonText: '确认发布', cancelButtonText: '取消', inputPlaceholder: '例如：完成一期设备布置',
  })
  const comment = typeof result === 'object' && 'value' in result ? String(result.value) : ''
  current = await digitalTwinApi.publish(current.id, current.version, comment)
  scene.value = current
  workingObjects.value = cloneObjects(current.publishedObjects)
  editing.value = false
  dirty.value = false
  resetHistory()
  ElMessage.success(`场景版本 V${current.publishedRevisionNo} 已发布。`)
}

async function openRevisions() {
  if (!scene.value) return
  revisions.value = await digitalTwinApi.revisions(scene.value.id)
  revisionDrawerOpen.value = true
}

async function rollback(revision: SceneRevision) {
  if (!scene.value) return
  await ElMessageBox.confirm(`确定把草稿恢复为 V${revision.revisionNo} 的内容吗？恢复后仍需重新发布。`, '版本恢复', { type: 'warning' })
  const current = await digitalTwinApi.rollback(scene.value.id, scene.value.version, revision.revisionNo)
  scene.value = current
  editing.value = true
  initializeWorkingObjects(current)
  revisionDrawerOpen.value = false
  dirty.value = true
  ElMessage.success('历史版本已恢复到草稿。')
}

function exportPlan() {
  const dataUrl = canvas.value?.exportPlan()
  if (!dataUrl || !scene.value) return
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = `${scene.value.siteName}-三维设备俯视图-${new Date().toISOString().slice(0, 10)}.png`
  link.click()
  ElMessage.success('俯视图已经生成。')
}

function hasLiveData(object: SceneObject) {
  return Boolean(object.device?.lastHeartbeatAt || object.device?.lastDataAt)
}

function dataState(object: SceneObject) {
  if (!object.device) return 'SCENE'
  if (object.device.enabledStatus !== 'ENABLED') return 'DISABLED'
  if (!hasLiveData(object) && object.config?.mockData) return 'MOCK'
  if (!hasLiveData(object)) return 'NO_DATA'
  return object.device.onlineStatus
}

function dataStateText(object: SceneObject) {
  return ({ SCENE: '场景素材', DISABLED: '已停用', MOCK: '模拟运行', NO_DATA: '仅台账', ONLINE: '实时在线', OFFLINE: '数据中断' })[dataState(object)] || dataState(object)
}

function round(value: number) { return Math.round(value * 100) / 100 }

onMounted(initialize)
</script>

<template>
  <div class="page digital-twin-page" v-loading="loading">
    <PageHeader title="三维现场" description="布置施工设备、查看运行数据并导出带图例的现场俯视图">
      <div class="header-actions">
        <el-select v-model="siteId" filterable class="site-select" @change="loadScene">
          <el-option v-for="site in sites" :key="site.id" :label="site.name" :value="site.id" />
        </el-select>
        <el-button @click="openRevisions"><History :size="16" />版本</el-button>
        <el-button v-if="canExport" @click="exportPlan"><Download :size="16" />导出俯视图</el-button>
        <el-button v-if="!editing && canEdit" type="primary" @click="enterEdit"><PencilRuler :size="16" />编辑场景</el-button>
        <template v-else-if="editing">
          <el-button @click="exitEdit">退出编辑</el-button>
          <el-button type="primary" :loading="saving" :disabled="!dirty" @click="saveDraft"><Save :size="16" />保存草稿</el-button>
          <el-button v-if="canPublish" type="success" :loading="saving" @click="publishScene"><Send :size="16" />发布</el-button>
        </template>
      </div>
    </PageHeader>

    <section v-if="scene" class="scene-summary card">
      <div><span>当前工地</span><strong>{{ scene.siteName }}</strong></div>
      <div><span>场景版本</span><strong>{{ scene.publishedRevisionNo ? `V${scene.publishedRevisionNo}` : '尚未发布' }}</strong></div>
      <div><span>已布置设备</span><strong>{{ deviceObjects.length }}</strong></div>
      <div><span>实时在线</span><strong class="success">{{ liveCount }}</strong></div>
      <div><span>模拟运行</span><strong class="mock">{{ mockCount }}</strong></div>
      <div><span>仅有台账</span><strong class="info">{{ noDataCount }}</strong></div>
      <div class="legend-inline"><i class="green"></i>实时在线<i class="orange"></i>数据中断<i class="purple"></i>模拟数据<i class="blue"></i>仅台账<i class="gray"></i>停用</div>
    </section>

    <section v-if="scene" class="workspace card">
      <aside class="asset-panel">
        <header><div><strong>{{ editing ? '设备与素材' : '场景对象' }}</strong><span>{{ workingObjects.length }} 个对象</span></div><Layers3 :size="19" /></header>
        <template v-if="editing">
          <div class="panel-section-title"><Radio :size="15" />未布置设备 <em>{{ unplacedDevices.length }}</em></div>
          <div class="asset-list device-assets">
            <button
              v-for="device in unplacedDevices" :key="device.id" draggable="true"
              @dragstart="startDeviceDrag($event, device)"
            >
              <span class="asset-swatch" :style="{ background: assets.find(item => item.deviceTypeCode === typeCodeById.get(device.deviceTypeId))?.previewColor || '#94a3b8' }"></span>
              <span><b>{{ device.deviceName }}</b><small>{{ device.deviceTypeName }} · {{ device.deviceCode }}</small></span>
              <Move3D :size="15" />
            </button>
            <p v-if="!unplacedDevices.length" class="empty-copy">当前工地的设备都已布置</p>
          </div>
          <div class="panel-section-title"><BoxSelect :size="15" />场景素材</div>
          <div class="asset-list context-assets">
            <button v-for="asset in contextAssets" :key="asset.id" draggable="true" @dragstart="startAssetDrag($event, asset)">
              <span class="asset-swatch" :style="{ background: asset.previewColor }"></span>
              <span><b>{{ asset.assetName }}</b><small>可重复拖入</small></span>
              <Move3D :size="15" />
            </button>
          </div>
        </template>
        <div v-else class="object-list">
          <button v-for="object in workingObjects" :key="object.objectKey" :class="{ active: selectedKey === object.objectKey }" @click="handleSelect(object.objectKey)">
            <span class="asset-swatch" :style="{ background: object.modelAsset.previewColor }"></span>
            <span><b>{{ object.displayName }}</b><small>{{ dataStateText(object) }}</small></span>
            <CircleDot :size="13" :class="dataState(object).toLowerCase()" />
          </button>
          <p v-if="!workingObjects.length" class="empty-copy">场景尚未布置，请由设备管理员进入编辑模式</p>
        </div>
      </aside>

      <main class="canvas-panel">
        <div class="canvas-toolbar">
          <button title="透视视角" @click="canvas?.setView('perspective')"><Maximize2 :size="17" /></button>
          <button title="俯视视角" @click="canvas?.setView('top')"><Camera :size="17" /></button>
          <button title="正面视角" @click="canvas?.setView('front')"><Eye :size="17" /></button>
          <button title="聚焦选中" :disabled="!selectedKey" @click="canvas?.focusSelected()"><Focus :size="17" /></button>
          <span v-if="editing"></span>
          <button v-if="editing" :class="{ active: transformMode === 'translate' }" title="移动" @click="transformMode = 'translate'"><Move3D :size="17" /></button>
          <button v-if="editing" :class="{ active: transformMode === 'rotate' }" title="旋转" @click="transformMode = 'rotate'"><Rotate3D :size="17" /></button>
          <button v-if="editing" :class="{ active: transformMode === 'scale' }" title="缩放" @click="transformMode = 'scale'"><Scaling :size="17" /></button>
          <button v-if="editing" title="撤销" :disabled="historyIndex <= 0" @click="undo"><Undo2 :size="17" /></button>
          <button v-if="editing" title="重做" :disabled="historyIndex >= historyStack.length - 1" @click="redo"><Redo2 :size="17" /></button>
        </div>
        <SiteSceneCanvas
          ref="canvas" :scene-config="scene" :objects="workingObjects" :selected-key="selectedKey"
          :editable="editing" :transform-mode="transformMode" @select="handleSelect" @transform="applyTransform"
          @drop-device="addDevice" @drop-asset="addAsset"
        />
      </main>

      <aside class="inspector-panel">
        <header><div><strong>属性与管理</strong><span>{{ selectedObject ? selectedObject.modelAsset.assetName : '场景设置' }}</span></div><MousePointer2 :size="19" /></header>
        <template v-if="selectedObject">
          <div class="selected-identity">
            <span :style="{ background: `${selectedObject.modelAsset.previewColor}20`, color: selectedObject.modelAsset.previewColor }"><BoxSelect :size="21" /></span>
            <div><strong>{{ selectedObject.displayName }}</strong><small>{{ selectedObject.device?.deviceCode || '场景素材' }}</small></div>
            <StatusTag v-if="selectedObject.device" :status="selectedObject.device.onlineStatus" />
          </div>
          <el-form label-position="top" size="small" class="object-form">
            <el-form-item label="显示名称"><el-input v-model="selectedObject.displayName" :disabled="!editing || selectedObject.locked" @change="markChanged" /></el-form-item>
            <div class="number-grid three"><el-form-item label="X / 米"><el-input-number v-model="selectedObject.positionX" :disabled="!editing || selectedObject.locked" :controls="false" @change="markChanged" /></el-form-item><el-form-item label="Y / 高度"><el-input-number v-model="selectedObject.positionY" :disabled="!editing || selectedObject.locked" :controls="false" @change="markChanged" /></el-form-item><el-form-item label="Z / 米"><el-input-number v-model="selectedObject.positionZ" :disabled="!editing || selectedObject.locked" :controls="false" @change="markChanged" /></el-form-item></div>
            <el-form-item label="朝向角度"><el-slider :model-value="Math.round(selectedObject.rotationY * 180 / Math.PI)" :disabled="!editing || selectedObject.locked" :min="-180" :max="180" @change="(value: number | number[]) => { selectedObject!.rotationY = Number(value) * Math.PI / 180; markChanged() }" /></el-form-item>
            <div class="number-grid three"><el-form-item label="宽度比例"><el-input-number v-model="selectedObject.scaleX" :disabled="!editing || selectedObject.locked" :min="0.1" :max="20" :step="0.1" :controls="false" @change="markChanged" /></el-form-item><el-form-item label="高度比例"><el-input-number v-model="selectedObject.scaleY" :disabled="!editing || selectedObject.locked" :min="0.1" :max="20" :step="0.1" :controls="false" @change="markChanged" /></el-form-item><el-form-item label="深度比例"><el-input-number v-model="selectedObject.scaleZ" :disabled="!editing || selectedObject.locked" :min="0.1" :max="20" :step="0.1" :controls="false" @change="markChanged" /></el-form-item></div>
            <div v-if="editing" class="object-toggles">
              <el-button @click="selectedObject.locked = !selectedObject.locked; markChanged()"><Lock v-if="selectedObject.locked" :size="15" /><Unlock v-else :size="15" />{{ selectedObject.locked ? '解除锁定' : '锁定位置' }}</el-button>
              <el-button @click="selectedObject.visible = !selectedObject.visible; markChanged()"><Eye :size="15" />{{ selectedObject.visible ? '隐藏' : '显示' }}</el-button>
            </div>
          </el-form>
          <div class="inspector-actions">
            <el-button v-if="selectedObject.device" type="primary" @click="deviceDrawerOpen = true">查看设备数据</el-button>
            <el-button v-if="editing && selectedObject.objectType === 'CONTEXT'" @click="duplicateSelected">复制素材</el-button>
            <el-button v-if="editing" type="danger" plain @click="removeSelected"><Trash2 :size="15" />移除</el-button>
          </div>
        </template>
        <template v-else>
          <el-form v-if="scene" label-position="top" size="small" class="scene-form">
            <el-form-item label="场景名称"><el-input v-model="scene.sceneName" :disabled="!editing" @change="markChanged" /></el-form-item>
            <div class="number-grid"><el-form-item label="场地宽度 / 米"><el-input-number v-model="scene.widthM" :disabled="!editing" :min="10" :max="5000" :controls="false" @change="markChanged" /></el-form-item><el-form-item label="场地深度 / 米"><el-input-number v-model="scene.depthM" :disabled="!editing" :min="10" :max="5000" :controls="false" @change="markChanged" /></el-form-item></div>
            <el-form-item label="北向偏角"><el-slider v-model="scene.northOffsetDeg" :disabled="!editing" :min="-180" :max="180" @change="markChanged" /></el-form-item>
          </el-form>
          <div class="help-card"><strong>操作说明</strong><p v-if="editing">从左侧拖入设备或场景素材。选择对象后使用三维坐标轴移动、旋转和缩放，完成后保存草稿并发布。</p><p v-else>点击场景中的设备可以查看最新数据。蓝色状态表示只有设备台账，尚无真实心跳或采集数据。</p></div>
        </template>
      </aside>
    </section>

    <DeviceDetailDrawer v-model="deviceDrawerOpen" :object="selectedObject" />
    <el-drawer v-model="revisionDrawerOpen" title="场景发布历史" size="440px">
      <el-timeline v-if="revisions.length">
        <el-timeline-item v-for="revision in revisions" :key="revision.id" :timestamp="revision.createdAt.replace('T', ' ').slice(0, 19)" placement="top">
          <div class="revision-card"><strong>版本 V{{ revision.revisionNo }}</strong><span>{{ revision.objectCount }} 个对象</span><p>{{ revision.comment || '未填写发布说明' }}</p><el-button v-if="canPublish" link type="primary" @click="rollback(revision)">恢复为草稿</el-button></div>
        </el-timeline-item>
      </el-timeline>
      <el-empty v-else description="场景尚未发布版本" />
    </el-drawer>
  </div>
</template>

<style scoped>
.digital-twin-page { min-width: 1020px; }
.header-actions { display: flex; align-items: center; gap: 8px; }.site-select { width: 220px; }
.scene-summary { min-height: 72px; display: grid; grid-template-columns: repeat(6, minmax(90px, 1fr)) minmax(360px, auto); align-items: center; padding: 12px 18px; gap: 10px; }
.scene-summary > div:not(.legend-inline) { padding-left: 16px; border-left: 1px solid var(--color-border); }.scene-summary > div:first-child { padding-left: 0; border-left: 0; }.scene-summary span,.scene-summary strong { display: block; }.scene-summary span { color: var(--color-text-secondary); font-size: 11px; }.scene-summary strong { margin-top: 5px; font-size: 15px; }.scene-summary .success { color: #16a34a; }.scene-summary .mock { color: #7c3aed; }.scene-summary .info { color: #2563eb; }
.legend-inline { display: flex; align-items: center; justify-content: flex-end; gap: 5px; color: var(--color-text-secondary); font-size: 11px; white-space: nowrap; }.legend-inline i { width: 8px; height: 8px; margin-left: 7px; border-radius: 50%; }.green { background: #22c55e; }.orange { background: #f59e0b; }.purple { background: #8b5cf6; }.blue { background: #3b82f6; }.gray { background: #94a3b8; }
.workspace { display: grid; grid-template-columns: 270px minmax(560px, 1fr) 300px; min-height: 650px; overflow: hidden; }
.asset-panel,.inspector-panel { min-width: 0; background: #fff; }.asset-panel { border-right: 1px solid var(--color-border); }.inspector-panel { border-left: 1px solid var(--color-border); }
.asset-panel > header,.inspector-panel > header { min-height: 62px; display: flex; align-items: center; justify-content: space-between; padding: 0 15px; border-bottom: 1px solid var(--color-border); }.asset-panel header span,.inspector-panel header span { display: block; margin-top: 3px; color: var(--color-text-secondary); font-size: 11px; }
.panel-section-title { display: flex; align-items: center; gap: 6px; padding: 14px 12px 8px; color: #475569; font-size: 12px; font-weight: 600; }.panel-section-title em { min-width: 20px; height: 20px; display: grid; place-items: center; margin-left: auto; border-radius: 10px; color: #1677ff; background: #eaf3ff; font-size: 10px; font-style: normal; }
.asset-list,.object-list { padding: 5px 8px 10px; }.device-assets { max-height: 290px; overflow: auto; }.context-assets { display: grid; grid-template-columns: 1fr; }.asset-list button,.object-list button { width: 100%; min-height: 56px; display: grid; grid-template-columns: 12px 1fr 18px; align-items: center; gap: 9px; padding: 8px; border: 1px solid transparent; border-radius: 7px; color: inherit; background: transparent; text-align: left; cursor: grab; }.asset-list button:hover,.object-list button:hover,.object-list button.active { border-color: #bdd8fb; background: #f1f7ff; }.asset-list b,.asset-list small,.object-list b,.object-list small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }.asset-list b,.object-list b { font-size: 12px; }.asset-list small,.object-list small { margin-top: 3px; color: var(--color-text-secondary); font-size: 10px; }.asset-swatch { width: 10px; height: 34px; border-radius: 4px; }.empty-copy { padding: 16px 8px; color: var(--color-text-muted); font-size: 11px; line-height: 1.6; text-align: center; }.object-list svg.online { color: #22c55e; }.object-list svg.offline { color: #f59e0b; }.object-list svg.mock { color: #8b5cf6; }.object-list svg.no_data { color: #3b82f6; }.object-list svg.disabled { color: #94a3b8; }
.canvas-panel { position: relative; min-width: 0; background: #dce8f3; }.canvas-toolbar { position: absolute; z-index: 6; top: 12px; left: 12px; display: flex; padding: 5px; gap: 3px; border: 1px solid rgb(148 163 184 / 38%); border-radius: 7px; background: rgb(255 255 255 / 92%); box-shadow: 0 5px 18px rgb(15 35 58 / 12%); }.canvas-toolbar button { width: 32px; height: 32px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 5px; color: #475569; background: transparent; cursor: pointer; }.canvas-toolbar button:hover,.canvas-toolbar button.active { color: #1677ff; background: #eaf3ff; }.canvas-toolbar button:disabled { opacity: .35; cursor: default; }.canvas-toolbar > span { width: 1px; margin: 4px; background: var(--color-border); }
.selected-identity { display: grid; grid-template-columns: 42px 1fr auto; align-items: center; gap: 9px; padding: 14px; border-bottom: 1px solid var(--color-border); }.selected-identity > span { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 7px; }.selected-identity strong,.selected-identity small { display: block; }.selected-identity strong { font-size: 13px; }.selected-identity small { margin-top: 3px; color: var(--color-text-secondary); font-size: 10px; }
.object-form,.scene-form { padding: 14px; }.number-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }.number-grid.three { grid-template-columns: repeat(3, 1fr); }.number-grid :deep(.el-input-number) { width: 100%; }.object-toggles { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }.inspector-actions { display: grid; padding: 0 14px 14px; gap: 7px; }.help-card { margin: 14px; padding: 13px; color: #375b91; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; }.help-card strong { font-size: 12px; }.help-card p { margin: 7px 0 0; font-size: 11px; line-height: 1.7; }.revision-card { padding: 12px; border: 1px solid var(--color-border); border-radius: 8px; }.revision-card > span { float: right; color: var(--color-text-secondary); font-size: 11px; }.revision-card p { margin: 8px 0; color: var(--color-text-secondary); font-size: 12px; }
@media (max-width: 1280px) { .workspace { grid-template-columns: 230px minmax(520px, 1fr) 270px; }.scene-summary { grid-template-columns: repeat(5, 1fr); }.legend-inline { grid-column: 1 / -1; justify-content: flex-start; } }
</style>
