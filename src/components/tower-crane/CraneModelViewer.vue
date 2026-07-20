<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Box3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  GridHelper,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Box as BoxIcon, Expand, Focus, Minus, Plus, RotateCcw, Scan } from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    boomAngle: number
    trolleyPosition: number
    hookHeight: number
    compact?: boolean
  }>(),
  { boomAngle: 0, trolleyPosition: 12, hookHeight: 12, compact: false },
)

const emit = defineEmits<{
  loaded: [nodeCount: number]
  motionReady: []
  error: [message: string]
}>()

const host = ref<HTMLDivElement>()
const loadingProgress = ref(0)
const loadState = ref<'loading' | 'ready' | 'error'>('loading')
const rendererInfo = ref('正在加载模型')

let scene: Scene | undefined
let camera: PerspectiveCamera | undefined
let renderer: WebGLRenderer | undefined
let controls: OrbitControls | undefined
let modelRoot: Group | undefined
let slewingPivot: Group | undefined
let trolleyAnchor: Group | undefined
let ropeMesh: Mesh<CylinderGeometry, MeshStandardMaterial> | undefined
let hookAssembly: Group | undefined
let resizeObserver: ResizeObserver | undefined
let animationFrame = 0
let trolleyLocalY = 0
let currentBoomAngle = 0
let currentTrolleyPosition = 12
let currentHookHeight = 12
const boomDirection = new Vector3(0, 0, 1)

const defaultView = {
  position: new Vector3(48, 34, 48),
  target: new Vector3(0, 20, 0),
}

function setCameraView(position: Vector3, target = defaultView.target) {
  if (!camera || !controls) return
  camera.position.copy(position)
  controls.target.copy(target)
  controls.update()
}

function resetView() {
  setCameraView(defaultView.position.clone())
}

function setFrontView() {
  setCameraView(new Vector3(0, 28, 58), new Vector3(0, 20, 0))
}

function setSideView() {
  setCameraView(new Vector3(58, 28, 0), new Vector3(0, 20, 0))
}

function zoom(factor: number) {
  if (!camera || !controls) return
  const offset = camera.position.clone().sub(controls.target).multiplyScalar(factor)
  camera.position.copy(controls.target.clone().add(offset))
  controls.update()
}

async function toggleFullscreen() {
  if (!host.value) return
  if (document.fullscreenElement) await document.exitFullscreen()
  else await host.value.requestFullscreen()
}

function resize() {
  if (!host.value || !renderer || !camera) return
  const width = host.value.clientWidth
  const height = host.value.clientHeight
  if (width === 0 || height === 0) return
  renderer.setSize(width, height, false)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  camera.aspect = width / height
  camera.fov = props.compact && camera.aspect < 1.05 ? 60 : 42
  camera.updateProjectionMatrix()
}

function removeEmbeddedHoistGeometry(mesh: Mesh) {
  const geometry = mesh.geometry
  geometry.computeBoundingBox()
  const bounds = geometry.boundingBox
  const positions = geometry.getAttribute('position')
  if (!bounds || !positions) return

  const verticalSpan = bounds.max.z - bounds.min.z
  if (verticalSpan < 1000) return

  // In this source GLB, local Z points down from the jib. The lowest 80% of
  // Box069 is the baked rope/hook, while the lattice jib stays near max Z.
  const cutoffZ = bounds.max.z - verticalSpan * 0.2
  const sourceIndex = geometry.getIndex()
  const indexCount = sourceIndex?.count ?? positions.count
  const retainedIndices: number[] = []

  for (let offset = 0; offset + 2 < indexCount; offset += 3) {
    const a = sourceIndex?.getX(offset) ?? offset
    const b = sourceIndex?.getX(offset + 1) ?? offset + 1
    const c = sourceIndex?.getX(offset + 2) ?? offset + 2
    if (positions.getZ(a) < cutoffZ || positions.getZ(b) < cutoffZ || positions.getZ(c) < cutoffZ) {
      continue
    }
    retainedIndices.push(a, b, c)
  }

  if (retainedIndices.length === 0 || retainedIndices.length === indexCount) return
  geometry.setIndex(retainedIndices)
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
}

function createProgrammaticRig() {
  if (!modelRoot || !scene) return false

  modelRoot.updateMatrixWorld(true)
  const ring = modelRoot.getObjectByName('Box021')
  const mainBoom = modelRoot.getObjectByName('Object053')
  const cableAssembly = modelRoot.getObjectByName('Box069')
  if (!ring || !mainBoom || !cableAssembly) return false

  const pivotCenter = new Box3().setFromObject(ring).getCenter(new Vector3())
  const boomCenter = new Box3().setFromObject(mainBoom).getCenter(new Vector3())
  boomDirection.copy(boomCenter).sub(pivotCenter).setY(0).normalize()

  const cableMeshes: Mesh[] = []
  cableAssembly.traverse((object) => {
    const mesh = object as Mesh
    if (mesh.isMesh) cableMeshes.push(mesh)
  })
  if (cableMeshes.length < 2) return false

  const sortedMeshes = cableMeshes
    .map((mesh) => {
      const size = new Box3().setFromObject(mesh).getSize(new Vector3())
      return { mesh, volume: size.x * size.y * size.z }
    })
    .sort((a, b) => a.volume - b.volume)
  const trolleyMesh = sortedMeshes[0]?.mesh
  if (!trolleyMesh) return false

  const trolleyCenter = new Box3().setFromObject(trolleyMesh).getCenter(new Vector3())
  trolleyAnchor = new Group()
  trolleyAnchor.name = 'TrolleyAnchor_Runtime'
  trolleyAnchor.position.copy(trolleyCenter)
  scene.add(trolleyAnchor)
  trolleyAnchor.attach(trolleyMesh)

  // Box069 also contains the long jib mesh. Keep its remaining meshes visible after
  // extracting the smallest child as the trolley, otherwise the jib disappears.
  sortedMeshes.slice(1).forEach(({ mesh }) => removeEmbeddedHoistGeometry(mesh))

  slewingPivot = new Group()
  slewingPivot.name = 'SlewingPivot_Runtime'
  slewingPivot.position.copy(pivotCenter)
  scene.add(slewingPivot)

  const movingNames = ['Box021', 'Object052', 'Object053', 'Plane002', 'Box069']
  movingNames.forEach((name) => {
    const object = modelRoot?.getObjectByName(name)
    if (object) slewingPivot?.attach(object)
  })
  slewingPivot.attach(trolleyAnchor)
  trolleyLocalY = trolleyAnchor.position.y

  const ropeMaterial = new MeshStandardMaterial({
    color: '#d7e1ec',
    metalness: 0.45,
    roughness: 0.45,
  })
  ropeMesh = new Mesh(new CylinderGeometry(0.025, 0.025, 1, 8), ropeMaterial)
  ropeMesh.name = 'Rope_Runtime'
  trolleyAnchor.add(ropeMesh)

  const hookMaterial = new MeshStandardMaterial({
    color: '#f5b700',
    metalness: 0.35,
    roughness: 0.42,
  })
  hookAssembly = new Group()
  hookAssembly.name = 'HookAnchor_Runtime'
  const shank = new Mesh(new CylinderGeometry(0.06, 0.06, 0.4, 10), hookMaterial)
  shank.position.y = -0.18
  const hook = new Mesh(new TorusGeometry(0.25, 0.07, 10, 30, Math.PI * 1.62), hookMaterial)
  hook.position.y = -0.52
  hook.rotation.z = Math.PI * 0.2
  hookAssembly.add(shank, hook)
  trolleyAnchor.add(hookAssembly)

  currentBoomAngle = MathUtils.degToRad(props.boomAngle)
  currentTrolleyPosition = props.trolleyPosition
  currentHookHeight = props.hookHeight
  applyMotion(false)
  emit('motionReady')
  return true
}

function applyMotion(ease = true) {
  if (!slewingPivot || !trolleyAnchor || !ropeMesh || !hookAssembly) return
  const amount = ease ? 0.1 : 1
  const targetAngle = MathUtils.degToRad(props.boomAngle)
  const angleDelta =
    MathUtils.euclideanModulo(targetAngle - currentBoomAngle + Math.PI, Math.PI * 2) - Math.PI
  currentBoomAngle += angleDelta * amount
  currentTrolleyPosition = MathUtils.lerp(currentTrolleyPosition, props.trolleyPosition, amount)
  currentHookHeight = MathUtils.lerp(currentHookHeight, props.hookHeight, amount)

  slewingPivot.rotation.y = currentBoomAngle
  trolleyAnchor.position.x = boomDirection.x * currentTrolleyPosition
  trolleyAnchor.position.y = trolleyLocalY
  trolleyAnchor.position.z = boomDirection.z * currentTrolleyPosition

  const trolleyWorldHeight = slewingPivot.position.y + trolleyLocalY
  const ropeLength = MathUtils.clamp(trolleyWorldHeight - currentHookHeight, 1, 32)
  ropeMesh.scale.y = ropeLength
  ropeMesh.position.y = -ropeLength / 2 - 0.16
  hookAssembly.position.y = -ropeLength - 0.16

  if (renderer) {
    renderer.domElement.dataset.rigReady = 'true'
    renderer.domElement.dataset.pivotRotation = slewingPivot.rotation.y.toFixed(4)
    renderer.domElement.dataset.trolleyX = trolleyAnchor.position.x.toFixed(3)
    renderer.domElement.dataset.trolleyZ = trolleyAnchor.position.z.toFixed(3)
    renderer.domElement.dataset.ropeLength = ropeLength.toFixed(3)
    renderer.domElement.dataset.hookY = hookAssembly.position.y.toFixed(3)
  }
}

function renderLoop() {
  animationFrame = requestAnimationFrame(renderLoop)
  applyMotion()
  controls?.update()
  if (renderer && scene && camera) renderer.render(scene, camera)
}

function initScene() {
  if (!host.value) return
  scene = new Scene()
  scene.background = new Color('#132238')

  camera = new PerspectiveCamera(42, 1, 0.1, 500)
  renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = SRGBColorSpace
  renderer.shadowMap.enabled = false
  renderer.domElement.dataset.testid = 'tower-crane-canvas'
  host.value.appendChild(renderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.07
  controls.minDistance = 12
  controls.maxDistance = 140
  controls.maxPolarAngle = MathUtils.degToRad(88)

  scene.add(new HemisphereLight('#dbeafe', '#172235', 2.4))
  const keyLight = new DirectionalLight('#ffffff', 3.2)
  keyLight.position.set(30, 60, 35)
  scene.add(keyLight)
  const fillLight = new DirectionalLight('#9bd8ff', 1.8)
  fillLight.position.set(-35, 25, -25)
  scene.add(fillLight)

  const grid = new GridHelper(90, 45, '#42617d', '#263d56')
  grid.position.y = -0.02
  scene.add(grid)

  resetView()
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(host.value)
  resize()
  renderLoop()

  new GLTFLoader().load(
    '/models/tower-crane.glb',
    (gltf) => {
      if (!scene) return
      modelRoot = gltf.scene
      modelRoot.name = '塔吊模型'
      scene.add(modelRoot)

      const bounds = new Box3().setFromObject(modelRoot)
      const center = bounds.getCenter(new Vector3())
      modelRoot.position.x -= center.x
      modelRoot.position.z -= center.z
      modelRoot.position.y -= bounds.min.y
      modelRoot.updateMatrixWorld(true)

      let nodeCount = 0
      modelRoot.traverse((object) => {
        nodeCount += 1
        object.frustumCulled = true
      })

      const motionReady = createProgrammaticRig()

      loadState.value = 'ready'
      loadingProgress.value = 100
      rendererInfo.value = motionReady
        ? `${nodeCount} 个节点 · 动画映射已就绪`
        : `${nodeCount} 个场景节点`
      emit('loaded', nodeCount)
    },
    (event) => {
      if (event.total > 0) loadingProgress.value = Math.round((event.loaded / event.total) * 100)
    },
    (reason) => {
      loadState.value = 'error'
      rendererInfo.value = '模型加载失败'
      emit('error', reason instanceof Error ? reason.message : '无法读取塔吊模型')
    },
  )
}

onMounted(initScene)

onBeforeUnmount(() => {
  cancelAnimationFrame(animationFrame)
  resizeObserver?.disconnect()
  controls?.dispose()
  const disposedGeometries = new Set<unknown>()
  const disposedMaterials = new Set<unknown>()
  scene?.traverse((object) => {
    const mesh = object as Mesh
    if (!mesh.isMesh) return
    if (!disposedGeometries.has(mesh.geometry)) {
      mesh.geometry.dispose()
      disposedGeometries.add(mesh.geometry)
    }
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    materials.forEach((material) => {
      if (disposedMaterials.has(material)) return
      material.dispose()
      disposedMaterials.add(material)
    })
  })
  renderer?.dispose()
  renderer?.domElement.remove()
})
</script>

<template>
  <section class="viewer-shell" :class="{ compact }">
    <div class="viewer-toolbar" aria-label="模型视角工具栏">
      <div class="toolbar-group">
        <button class="viewer-tool" type="button" title="默认视角" @click="resetView">
          <Focus :size="17" />
        </button>
        <button class="viewer-tool" type="button" title="正面视角" @click="setFrontView">
          <Scan :size="17" />
        </button>
        <button class="viewer-tool" type="button" title="侧面视角" @click="setSideView">
          <BoxIcon :size="17" />
        </button>
      </div>
      <span class="toolbar-divider"></span>
      <div class="toolbar-group">
        <button class="viewer-tool" type="button" title="放大" @click="zoom(0.82)">
          <Plus :size="17" />
        </button>
        <button class="viewer-tool" type="button" title="缩小" @click="zoom(1.22)">
          <Minus :size="17" />
        </button>
        <button class="viewer-tool" type="button" title="复位" @click="resetView">
          <RotateCcw :size="17" />
        </button>
        <button class="viewer-tool" type="button" title="全屏" @click="toggleFullscreen">
          <Expand :size="17" />
        </button>
      </div>
    </div>

    <div ref="host" class="viewer-canvas">
      <div v-if="loadState === 'loading'" class="loading-panel">
        <span class="loading-spinner"></span>
        <strong>正在加载塔吊模型</strong>
        <div class="progress-track"><i :style="{ width: `${loadingProgress}%` }"></i></div>
        <small>{{ loadingProgress }}%</small>
      </div>
      <div v-else-if="loadState === 'error'" class="loading-panel error-panel">
        <strong>模型加载失败</strong>
        <small>请检查模型文件是否完整</small>
      </div>
    </div>

    <div class="viewer-status">
      <span
        ><i :class="loadState"></i
        >{{
          loadState === 'ready' ? '模型已加载' : loadState === 'error' ? '加载异常' : '资源加载中'
        }}</span
      >
      <span>{{ rendererInfo }}</span>
    </div>
  </section>
</template>

<style scoped>
.viewer-shell {
  position: relative;
  min-width: 0;
  height: 100%;
  min-height: 590px;
  overflow: hidden;
  background: #132238;
}

.viewer-shell.compact {
  height: 392px;
  min-height: 392px;
}

.viewer-toolbar {
  position: absolute;
  z-index: 3;
  top: 14px;
  right: 14px;
  display: flex;
  align-items: center;
  padding: 5px;
  gap: 4px;
  color: #dbeafe;
  background: rgb(11 31 58 / 88%);
  border: 1px solid rgb(148 163 184 / 22%);
  border-radius: 7px;
}

.toolbar-group {
  display: flex;
  gap: 2px;
}

.viewer-tool {
  display: grid;
  width: 32px;
  height: 32px;
  padding: 0;
  place-items: center;
  color: inherit;
  background: transparent;
  border: 0;
  border-radius: 5px;
  cursor: pointer;
}

.viewer-tool:hover {
  color: #fff;
  background: rgb(59 130 246 / 22%);
}
.toolbar-divider {
  width: 1px;
  height: 20px;
  background: rgb(148 163 184 / 25%);
}

.viewer-canvas,
.viewer-canvas :deep(canvas) {
  width: 100%;
  height: 100%;
  min-height: inherit;
}
.viewer-canvas :deep(canvas) {
  display: block;
}

.loading-panel {
  position: absolute;
  z-index: 2;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 12px;
  color: #e2e8f0;
  background: #132238;
}

.loading-panel strong {
  font-size: 14px;
  font-weight: 500;
}
.loading-panel small {
  color: #8fa5bd;
  font-size: 12px;
}

.loading-spinner {
  width: 28px;
  height: 28px;
  border: 2px solid #36516e;
  border-top-color: #60a5fa;
  border-radius: 50%;
  animation: spin 800ms linear infinite;
}

.progress-track {
  width: 180px;
  height: 3px;
  overflow: hidden;
  background: #29415c;
  border-radius: 2px;
}
.progress-track i {
  display: block;
  height: 100%;
  background: #3b82f6;
  transition: width 150ms ease;
}
.error-panel strong {
  color: #fca5a5;
}

.viewer-status {
  position: absolute;
  right: 14px;
  bottom: 12px;
  left: 14px;
  display: flex;
  justify-content: space-between;
  color: #8fa5bd;
  font-size: 11px;
  pointer-events: none;
}

.viewer-status span:first-child {
  display: flex;
  align-items: center;
  gap: 6px;
}
.viewer-status i {
  width: 6px;
  height: 6px;
  background: #94a3b8;
  border-radius: 50%;
}
.viewer-status i.ready {
  background: #22c55e;
}
.viewer-status i.error {
  background: #ef4444;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 1100px) {
  .viewer-shell {
    min-height: 520px;
  }

  .viewer-shell.compact {
    height: 392px;
    min-height: 392px;
  }
}

@media (max-width: 760px) {
  .viewer-shell.compact {
    height: 340px;
    min-height: 340px;
  }

  .viewer-shell.compact .viewer-toolbar {
    right: auto;
    left: 14px;
  }
}
</style>
