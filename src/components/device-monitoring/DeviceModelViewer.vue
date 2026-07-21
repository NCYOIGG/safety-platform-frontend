<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Box3,
  Color,
  DirectionalLight,
  Fog,
  GridHelper,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PointLight,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  Timer,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Box } from 'lucide-vue-next'
import { createDeviceMonitorModel } from '@/components/digital-twin/sceneModels'
import type { DeviceMonitorType } from '@/types/deviceMonitoring'

const props = defineProps<{
  typeCode: DeviceMonitorType
  accent: string
  online: boolean
  risk: 'NORMAL' | 'WARNING' | 'SERIOUS' | 'CRITICAL'
  telemetry?: Record<string, unknown>
}>()

const host = ref<HTMLDivElement>()
const unavailable = ref(false)
const timer = new Timer()
const homePosition = new Vector3()
const homeTarget = new Vector3()
let renderer: WebGLRenderer | undefined
let camera: PerspectiveCamera | undefined
let scene: Scene | undefined
let controls: OrbitControls | undefined
let resizeObserver: ResizeObserver | undefined
let modelContainer: Group | undefined
let grid: GridHelper | undefined
let statusRing: Mesh<TorusGeometry, MeshBasicMaterial> | undefined
let statusLight: PointLight | undefined
let liftCage: Object3D | undefined
let leftDoor: Object3D | undefined
let rightDoor: Object3D | undefined
let pitWater: Object3D | undefined
let targetLiftY = 8
let targetLeftDoorX = -0.94
let targetRightDoorX = 0.94
let targetWaterY = -1.62

function statusColor() {
  if (!props.online) return '#64748b'
  if (props.risk === 'CRITICAL') return '#ef4444'
  if (props.risk === 'SERIOUS') return '#f97316'
  if (props.risk === 'WARNING') return '#f59e0b'
  return props.accent
}

function numberMetric(code: string) {
  const value = props.telemetry?.[code]
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function disposeObject(object: Object3D) {
  object.traverse((child) => {
    if (!(child instanceof Mesh)) return
    child.geometry.dispose()
    const materials = Array.isArray(child.material) ? child.material : [child.material]
    materials.forEach((item) => item.dispose())
  })
}

function clearModel() {
  if (modelContainer && scene) {
    scene.remove(modelContainer)
    disposeObject(modelContainer)
  }
  if (grid && scene) {
    scene.remove(grid)
    grid.geometry.dispose()
    const materials = Array.isArray(grid.material) ? grid.material : [grid.material]
    materials.forEach((item) => item.dispose())
  }
  if (statusRing && scene) {
    scene.remove(statusRing)
    statusRing.geometry.dispose()
    statusRing.material.dispose()
  }
  modelContainer = undefined
  grid = undefined
  statusRing = undefined
  liftCage = undefined
  leftDoor = undefined
  rightDoor = undefined
  pitWater = undefined
}

function cameraPose() {
  if (props.typeCode === 'CONSTRUCTION_LIFT') return new Vector3(8.8, 4.8, 15.5)
  if (props.typeCode === 'HIGH_FORMWORK') return new Vector3(11.5, 8.2, 13.5)
  if (props.typeCode === 'DEEP_PIT') return new Vector3(12.5, 10.5, 14)
  return new Vector3(12, 7.5, 15)
}

function resetView() {
  if (!camera || !controls) return
  camera.position.copy(homePosition)
  controls.target.copy(homeTarget)
  camera.lookAt(homeTarget)
  controls.update()
}

function applyTelemetryTargets() {
  const floor = numberMetric('FLOOR')
  targetLiftY = floor == null ? 8 : MathUtils.lerp(2.4, 24.2, MathUtils.clamp((floor + 10) / 210, 0, 1))
  const doorOpen = String(props.telemetry?.DOOR_STATUS || '').toUpperCase() === 'OPEN'
  targetLeftDoorX = doorOpen ? -1.72 : -0.94
  targetRightDoorX = doorOpen ? 1.72 : 0.94
  const waterLevel = numberMetric('WATER_LEVEL_M')
  targetWaterY = waterLevel == null ? -1.62 : MathUtils.lerp(-1.72, -0.7, MathUtils.clamp((waterLevel + 50) / 70, 0, 1))
}

function updateStatus() {
  const color = new Color(statusColor())
  if (statusRing) statusRing.material.color.copy(color)
  if (statusLight) {
    statusLight.color.copy(color)
    statusLight.intensity = props.online ? 22 : 7
  }
  if (controls) controls.autoRotate = props.online && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function buildModel() {
  if (!scene || !camera || !controls) return
  clearModel()

  const model = createDeviceMonitorModel(props.typeCode, props.accent)
  const bounds = new Box3().setFromObject(model)
  const center = bounds.getCenter(new Vector3())
  const size = bounds.getSize(new Vector3())
  const scale = 10 / Math.max(size.x, size.y, size.z, 1)
  model.position.sub(center)

  modelContainer = new Group()
  modelContainer.scale.setScalar(scale)
  modelContainer.add(model)
  scene.add(modelContainer)

  const groundY = -(size.y * scale) / 2 - 0.28
  grid = new GridHelper(18, 18, new Color('#3f6689'), new Color('#24425f'))
  grid.position.y = groundY
  const gridMaterials = Array.isArray(grid.material) ? grid.material : [grid.material]
  gridMaterials.forEach((item) => { item.transparent = true; item.opacity = 0.34 })
  scene.add(grid)

  statusRing = new Mesh(
    new TorusGeometry(5.3, 0.035, 8, 128),
    new MeshBasicMaterial({ color: statusColor(), transparent: true, opacity: 0.72 }),
  )
  statusRing.rotation.x = -Math.PI / 2
  statusRing.position.y = groundY + 0.05
  scene.add(statusRing)

  liftCage = model.getObjectByName('lift-cage')
  leftDoor = model.getObjectByName('lift-door-left')
  rightDoor = model.getObjectByName('lift-door-right')
  pitWater = model.getObjectByName('pit-water')
  applyTelemetryTargets()

  homePosition.copy(cameraPose())
  homeTarget.set(2.4, props.typeCode === 'DEEP_PIT' ? -0.5 : 0, 0)
  resetView()
  updateStatus()
}

function resize() {
  if (!host.value || !renderer || !camera) return
  const width = Math.max(host.value.clientWidth, 1)
  const height = Math.max(host.value.clientHeight, 1)
  renderer.setSize(width, height, false)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
}

function render() {
  if (!renderer || !scene || !camera || !controls) return
  timer.update()
  const elapsed = timer.getElapsed()
  controls.update()
  if (liftCage) liftCage.position.y = MathUtils.lerp(liftCage.position.y, targetLiftY, 0.035)
  if (leftDoor) leftDoor.position.x = MathUtils.lerp(leftDoor.position.x, targetLeftDoorX, 0.055)
  if (rightDoor) rightDoor.position.x = MathUtils.lerp(rightDoor.position.x, targetRightDoorX, 0.055)
  if (pitWater) pitWater.position.y = MathUtils.lerp(pitWater.position.y, targetWaterY, 0.035)
  if (statusRing) statusRing.material.opacity = props.online ? 0.62 + Math.sin(elapsed * 2) * 0.12 : 0.28
  if (statusLight) statusLight.intensity = (props.online ? 20 : 6) + Math.sin(elapsed * 2.4) * (props.online ? 3 : 1)
  renderer.render(scene, camera)
}

onMounted(() => {
  if (!host.value) return
  try {
    scene = new Scene()
    scene.fog = new Fog('#10243d', 20, 42)
    camera = new PerspectiveCamera(36, 1, 0.1, 100)
    renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.outputColorSpace = SRGBColorSpace
    renderer.shadowMap.enabled = true
    renderer.domElement.setAttribute('aria-label', `${props.typeCode} 三维设备模型`)
    host.value.appendChild(renderer.domElement)

    controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.enablePan = false
    controls.autoRotateSpeed = 0.7
    controls.minDistance = 9
    controls.maxDistance = 28
    controls.minPolarAngle = Math.PI * 0.2
    controls.maxPolarAngle = Math.PI * 0.48

    scene.add(new HemisphereLight('#d9f4ff', '#142235', 2.6))
    const keyLight = new DirectionalLight('#ffffff', 3.2)
    keyLight.position.set(9, 14, 10)
    keyLight.castShadow = true
    scene.add(keyLight)
    const fillLight = new DirectionalLight('#6dd5ff', 1.5)
    fillLight.position.set(-10, 6, -8)
    scene.add(fillLight)
    statusLight = new PointLight(statusColor(), 20, 28, 1.8)
    statusLight.position.set(0, 6, 4)
    scene.add(statusLight)

    buildModel()
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(host.value)
    resize()
    renderer.setAnimationLoop(render)
  } catch {
    unavailable.value = true
  }
})

watch(() => [props.typeCode, props.accent], buildModel)
watch(() => [props.online, props.risk], updateStatus)
watch(() => props.telemetry, applyTelemetryTargets, { deep: true })

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  renderer?.setAnimationLoop(null)
  controls?.dispose()
  clearModel()
  renderer?.dispose()
  renderer?.domElement.remove()
})

defineExpose({ resetView })
</script>

<template>
  <div ref="host" class="device-model-viewer">
    <div v-if="unavailable" class="model-unavailable">
      <Box :size="44" :stroke-width="1.2" />
      <span>当前浏览器无法渲染三维模型</span>
    </div>
  </div>
</template>

<style scoped>
.device-model-viewer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  touch-action: none;
}

.device-model-viewer :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
  outline: none;
}

.model-unavailable {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 10px;
  color: #8fa5bd;
  font-size: 12px;
}
</style>
