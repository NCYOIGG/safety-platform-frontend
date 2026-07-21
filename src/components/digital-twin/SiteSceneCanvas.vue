<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch, type ComponentPublicInstance } from 'vue'
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  BoxHelper,
  Color,
  DirectionalLight,
  Fog,
  GridHelper,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Object3D,
  PerspectiveCamera,
  PCFSoftShadowMap,
  PlaneGeometry,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'
import { createLabel, createSceneModel, createStatusRing } from './sceneModels'
import type { SceneObject, SceneTransform, SceneTransformMode, SiteScene } from '@/types/digitalTwin'

const props = defineProps<{
  sceneConfig: SiteScene
  objects: SceneObject[]
  selectedKey?: string
  editable: boolean
  transformMode: SceneTransformMode
}>()

const emit = defineEmits<{
  select: [objectKey?: string]
  transform: [objectKey: string, transform: SceneTransform]
  dropDevice: [deviceId: number, positionX: number, positionZ: number]
  dropAsset: [assetId: number, positionX: number, positionZ: number]
}>()

let host: HTMLDivElement | undefined
let scene: Scene | undefined
let renderer: WebGLRenderer | undefined
let camera: PerspectiveCamera | undefined
let orbit: OrbitControls | undefined
let transform: TransformControls | undefined
let transformHelper: Object3D | undefined
let ground: Mesh | undefined
let objectRoot: Group | undefined
let selectionHelper: BoxHelper | undefined
let resizeObserver: ResizeObserver | undefined
let animationFrame = 0
let transformDragging = false
const raycaster = new Raycaster()
const pointer = new Vector2()
const roots = new Map<string, Group>()
const gltfLoader = new GLTFLoader()
const glbCache = new Map<string, Promise<Group>>()

function mountHost(element: Element | ComponentPublicInstance | null) {
  host = element instanceof HTMLDivElement ? element : undefined
}

function init() {
  if (!host) return
  scene = new Scene()
  scene.background = new Color('#d7e8f3')
  scene.fog = new Fog('#d7e8f3', 210, 560)
  renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFSoftShadowMap
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.domElement.dataset.testid = 'digital-twin-canvas'
  renderer.domElement.addEventListener('pointerdown', selectFromPointer)
  renderer.domElement.addEventListener('dragover', allowDrop)
  renderer.domElement.addEventListener('drop', handleDrop)
  host.appendChild(renderer.domElement)

  camera = new PerspectiveCamera(46, 1, 0.1, 3000)
  orbit = new OrbitControls(camera, renderer.domElement)
  orbit.enableDamping = true
  orbit.dampingFactor = 0.08
  orbit.maxPolarAngle = Math.PI * 0.49
  orbit.minDistance = 12
  orbit.maxDistance = 700

  transform = new TransformControls(camera, renderer.domElement)
  transform.setSize(0.9)
  transform.setTranslationSnap(0.5)
  transform.setRotationSnap(Math.PI / 12)
  transform.addEventListener('dragging-changed', (event) => {
    transformDragging = Boolean(event.value)
    if (orbit) orbit.enabled = !transformDragging
  })
  transform.addEventListener('mouseUp', emitCurrentTransform)
  transformHelper = transform.getHelper()
  scene.add(transformHelper)

  scene.add(new AmbientLight('#ffffff', 1.25))
  scene.add(new HemisphereLight('#dff3ff', '#9c8b6f', 1.35))
  const sun = new DirectionalLight('#ffffff', 3.2)
  sun.position.set(80, 130, 60)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  scene.add(sun)
  const fill = new DirectionalLight('#b9dfff', 1.4)
  fill.position.set(-60, 50, -80)
  scene.add(fill)

  rebuildGround()
  rebuildObjects()
  setView('perspective')
  resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(host)
  resize()
  renderLoop()
}

function rebuildGround() {
  if (!scene) return
  if (ground) scene.remove(ground)
  const oldGrid = scene.getObjectByName('site-grid')
  if (oldGrid) scene.remove(oldGrid)
  const width = props.sceneConfig.widthM
  const depth = props.sceneConfig.depthM
  ground = new Mesh(
    new PlaneGeometry(width, depth),
    new MeshStandardMaterial({ color: '#d7d1c2', roughness: 0.98, metalness: 0 }),
  )
  ground.name = 'site-ground'
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)
  const grid = new GridHelper(Math.max(width, depth), 40, '#7290a9', '#b4c7d8')
  grid.name = 'site-grid'
  grid.position.y = 0.04
  scene.add(grid)
}

function rebuildObjects() {
  if (!scene) return
  transform?.detach()
  if (objectRoot) scene.remove(objectRoot)
  if (selectionHelper) scene.remove(selectionHelper)
  objectRoot = new Group()
  objectRoot.name = 'scene-objects'
  roots.clear()
  for (const object of props.objects) {
    if (!object.visible) continue
    const root = new Group()
    root.name = object.displayName
    root.userData.objectKey = object.objectKey
    const fallbackModel = createSceneModel(object)
    root.add(fallbackModel)
    root.position.set(object.positionX, object.positionY, object.positionZ)
    root.rotation.set(object.rotationX, object.rotationY, object.rotationZ)
    root.scale.set(object.scaleX, object.scaleY, object.scaleZ)
    const ring = createStatusRing(object)
    if (ring) root.add(ring)
    if (object.config?.showLabel !== false) {
      root.add(createLabel(object.displayName, object.objectKey === props.selectedKey))
    }
    root.traverse((child) => { child.userData.objectKey = object.objectKey })
    objectRoot.add(root)
    roots.set(object.objectKey, root)
    if (object.modelAsset.modelKind === 'GLB' && object.modelAsset.assetUrl) {
      void replaceWithGlb(root, fallbackModel, object)
    }
  }
  scene.add(objectRoot)
  syncSelection()
}

async function replaceWithGlb(root: Group, fallback: Group, object: SceneObject) {
  const url = object.modelAsset.assetUrl
  if (!url) return
  try {
    let sourcePromise = glbCache.get(url)
    if (!sourcePromise) {
      sourcePromise = new Promise<Group>((resolve, reject) => {
        gltfLoader.load(url, (gltf) => resolve(gltf.scene), undefined, reject)
      })
      glbCache.set(url, sourcePromise)
    }
    const source = await sourcePromise
    const model = cloneSkeleton(source) as Group
    const initial = new Box3().setFromObject(model)
    const size = initial.getSize(new Vector3())
    const targetHeight = Number(object.modelAsset.config?.heightM || 42)
    const factor = size.y > 0 ? targetHeight / size.y : 1
    model.scale.setScalar(factor)
    model.updateMatrixWorld(true)
    const bounds = new Box3().setFromObject(model)
    const center = bounds.getCenter(new Vector3())
    model.position.set(-center.x, -bounds.min.y, -center.z)
    model.traverse((child) => {
      child.userData.objectKey = object.objectKey
      const mesh = child as Mesh
      if (mesh.isMesh) {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })
    root.remove(fallback)
    root.add(model)
    selectionHelper?.update()
  } catch {
    // The lightweight procedural model remains visible when the optional GLB cannot be read.
  }
}

function syncSelection() {
  if (!scene) return
  transform?.detach()
  if (selectionHelper) {
    scene.remove(selectionHelper)
    selectionHelper.dispose()
    selectionHelper = undefined
  }
  if (!props.selectedKey) return
  const root = roots.get(props.selectedKey)
  const object = props.objects.find((item) => item.objectKey === props.selectedKey)
  if (!root || !object) return
  selectionHelper = new BoxHelper(root, 0x1677ff)
  scene.add(selectionHelper)
  if (props.editable && !object.locked) {
    transform?.attach(root)
    transform?.setMode(props.transformMode)
  }
}

function resize() {
  if (!host || !renderer || !camera) return
  const width = host.clientWidth
  const height = host.clientHeight
  if (!width || !height) return
  renderer.setSize(width, height, false)
  camera.aspect = width / height
  camera.updateProjectionMatrix()
}

function renderLoop() {
  animationFrame = requestAnimationFrame(renderLoop)
  orbit?.update()
  selectionHelper?.update()
  if (renderer && scene && camera) renderer.render(scene, camera)
}

function pointerOnCanvas(event: PointerEvent | DragEvent) {
  if (!renderer) return
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
}

function selectFromPointer(event: PointerEvent) {
  if (!camera || !objectRoot || transformDragging || event.button !== 0) return
  pointerOnCanvas(event)
  raycaster.setFromCamera(pointer, camera)
  const hit = raycaster.intersectObjects(objectRoot.children, true)[0]
  emit('select', hit?.object.userData.objectKey as string | undefined)
}

function allowDrop(event: DragEvent) {
  if (!props.editable) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
}

function groundPosition(event: DragEvent) {
  if (!camera || !ground) return null
  pointerOnCanvas(event)
  raycaster.setFromCamera(pointer, camera)
  return raycaster.intersectObject(ground, false)[0]?.point ?? null
}

function handleDrop(event: DragEvent) {
  if (!props.editable) return
  event.preventDefault()
  const position = groundPosition(event)
  if (!position || !event.dataTransfer) return
  const deviceId = Number(event.dataTransfer.getData('application/x-buildsafe-device'))
  const assetId = Number(event.dataTransfer.getData('application/x-buildsafe-scene-asset'))
  if (deviceId) emit('dropDevice', deviceId, position.x, position.z)
  else if (assetId) emit('dropAsset', assetId, position.x, position.z)
}

function emitCurrentTransform() {
  const root = transform?.object as Group | undefined
  const objectKey = root?.userData.objectKey as string | undefined
  if (!root || !objectKey) return
  emit('transform', objectKey, {
    positionX: round(root.position.x),
    positionY: round(root.position.y),
    positionZ: round(root.position.z),
    rotationX: round(root.rotation.x, 6),
    rotationY: round(root.rotation.y, 6),
    rotationZ: round(root.rotation.z, 6),
    scaleX: round(root.scale.x),
    scaleY: round(root.scale.y),
    scaleZ: round(root.scale.z),
  })
}

function round(value: number, scale = 4) {
  const factor = 10 ** scale
  return Math.round(value * factor) / factor
}

function setView(view: 'perspective' | 'top' | 'front') {
  if (!camera || !orbit) return
  const span = Math.max(props.sceneConfig.widthM, props.sceneConfig.depthM)
  if (view === 'top') {
    camera.position.set(0, span * 1.25, 0.001)
    camera.up.set(0, 0, -1)
  } else if (view === 'front') {
    camera.position.set(0, span * 0.35, span * 0.8)
    camera.up.set(0, 1, 0)
  } else {
    camera.position.set(span * 0.55, span * 0.48, span * 0.62)
    camera.up.set(0, 1, 0)
  }
  orbit.target.set(0, 0, 0)
  orbit.update()
}

function focusSelected() {
  if (!camera || !orbit || !props.selectedKey) return
  const root = roots.get(props.selectedKey)
  if (!root) return
  const target = root.getWorldPosition(new Vector3())
  const offset = camera.position.clone().sub(orbit.target).normalize().multiplyScalar(35)
  orbit.target.copy(target)
  camera.position.copy(target.clone().add(offset))
  orbit.update()
}

function exportPlan() {
  if (!renderer || !scene || !camera || !host) return ''
  transform?.detach()
  const previousSize = new Vector2()
  renderer.getSize(previousSize)
  const previousPixelRatio = renderer.getPixelRatio()
  const contentWidth = 1920
  const contentHeight = 900
  renderer.setPixelRatio(1)
  renderer.setSize(contentWidth, contentHeight, false)

  const aspect = contentWidth / contentHeight
  const halfWidth = props.sceneConfig.widthM / 2
  const halfDepth = props.sceneConfig.depthM / 2
  const verticalHalf = Math.max(halfDepth, halfWidth / aspect) * 1.08
  const horizontalHalf = verticalHalf * aspect
  const topCamera = new OrthographicCamera(-horizontalHalf, horizontalHalf, verticalHalf, -verticalHalf, 0.1, 3000)
  topCamera.position.set(0, Math.max(props.sceneConfig.widthM, props.sceneConfig.depthM) * 2, 0.001)
  topCamera.up.set(0, 0, -1)
  topCamera.lookAt(0, 0, 0)
  topCamera.updateProjectionMatrix()
  renderer.render(scene, topCamera)

  const output = document.createElement('canvas')
  output.width = 1920
  output.height = 1080
  const context = output.getContext('2d')!
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, output.width, output.height)
  context.fillStyle = '#102a43'
  context.font = '700 34px Microsoft YaHei, sans-serif'
  context.fillText(`${props.sceneConfig.siteName} · 三维设备俯视图`, 54, 52)
  context.fillStyle = '#64748b'
  context.font = '18px Microsoft YaHei, sans-serif'
  context.fillText(`场景：${props.sceneConfig.sceneName}  |  发布版本：${props.sceneConfig.publishedRevisionNo ?? '草稿'}`, 54, 82)
  context.drawImage(renderer.domElement, 0, 100, 1920, 900)
  drawNorthArrow(context)
  drawLegend(context)
  context.fillStyle = '#f8fafc'
  context.fillRect(0, 1000, 1920, 80)
  context.fillStyle = '#475569'
  context.font = '17px Microsoft YaHei, sans-serif'
  context.fillText(`生成时间：${new Date().toLocaleString('zh-CN', { hour12: false })}`, 54, 1034)
  context.fillText(`场地范围：${props.sceneConfig.widthM}m × ${props.sceneConfig.depthM}m`, 54, 1061)
  context.textAlign = 'right'
  context.fillText('状态：绿=实时在线，橙=数据中断，紫=内置模拟，蓝=仅台账，灰=停用', 1866, 1048)
  context.textAlign = 'left'

  renderer.setSize(previousSize.x, previousSize.y, false)
  renderer.setPixelRatio(previousPixelRatio)
  renderer.render(scene, camera)
  syncSelection()
  return output.toDataURL('image/png')
}

function drawNorthArrow(context: CanvasRenderingContext2D) {
  context.save()
  context.translate(1825, 150)
  context.rotate((props.sceneConfig.northOffsetDeg * Math.PI) / 180)
  context.fillStyle = 'rgba(255,255,255,.92)'
  context.strokeStyle = '#cbd5e1'
  context.lineWidth = 2
  context.fillRect(-45, -38, 90, 112)
  context.strokeRect(-45, -38, 90, 112)
  context.fillStyle = '#ef4444'
  context.beginPath()
  context.moveTo(0, -24)
  context.lineTo(-18, 28)
  context.lineTo(0, 18)
  context.lineTo(18, 28)
  context.closePath()
  context.fill()
  context.fillStyle = '#0f172a'
  context.font = '700 20px sans-serif'
  context.textAlign = 'center'
  context.fillText('N', 0, 58)
  context.restore()
}

function drawLegend(context: CanvasRenderingContext2D) {
  const items = [...new Map(props.objects.filter((item) => item.visible).map((item) => [
    item.modelAsset.assetCode,
    { name: item.modelAsset.assetName, color: item.modelAsset.previewColor },
  ])).values()]
  const height = 48 + items.length * 30
  context.fillStyle = 'rgba(255,255,255,.92)'
  context.strokeStyle = '#cbd5e1'
  context.lineWidth = 2
  context.fillRect(35, 120, 270, height)
  context.strokeRect(35, 120, 270, height)
  context.fillStyle = '#0f172a'
  context.font = '700 19px Microsoft YaHei, sans-serif'
  context.fillText('设备与场景图例', 55, 151)
  context.font = '16px Microsoft YaHei, sans-serif'
  items.forEach((item, index) => {
    const y = 180 + index * 30
    context.fillStyle = item.color
    context.fillRect(55, y - 15, 18, 18)
    context.fillStyle = '#334155'
    context.fillText(item.name, 84, y)
  })
}

watch(() => [props.sceneConfig.widthM, props.sceneConfig.depthM], rebuildGround)
watch(() => props.objects, rebuildObjects, { deep: true })
watch(() => props.selectedKey, rebuildObjects)
watch(() => props.editable, syncSelection)
watch(() => props.transformMode, (value) => transform?.setMode(value))

onMounted(init)
onBeforeUnmount(() => {
  cancelAnimationFrame(animationFrame)
  resizeObserver?.disconnect()
  renderer?.domElement.removeEventListener('pointerdown', selectFromPointer)
  renderer?.domElement.removeEventListener('dragover', allowDrop)
  renderer?.domElement.removeEventListener('drop', handleDrop)
  transform?.dispose()
  orbit?.dispose()
  renderer?.dispose()
  renderer?.domElement.remove()
})

defineExpose({ setView, focusSelected, exportPlan })
</script>

<template>
  <div :ref="mountHost" class="scene-canvas" :class="{ editable }">
    <div class="canvas-tip">
      <span v-if="editable">拖入设备或素材后，使用坐标轴调整位置</span>
      <span v-else>点击设备查看运行信息，滚轮缩放，鼠标拖动旋转视角</span>
    </div>
  </div>
</template>

<style scoped>
.scene-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 650px;
  overflow: hidden;
  background: #dce8f3;
}
.scene-canvas :deep(canvas) { display: block; width: 100%; height: 100%; outline: 0; }
.scene-canvas.editable { box-shadow: inset 0 0 0 2px rgb(22 119 255 / 45%); }
.canvas-tip {
  position: absolute;
  z-index: 3;
  right: 14px;
  bottom: 12px;
  padding: 7px 10px;
  color: #dbeafe;
  background: rgb(15 35 58 / 78%);
  border-radius: 5px;
  font-size: 11px;
  pointer-events: none;
}
@media (max-width: 1100px) { .scene-canvas { min-height: 560px; } }
</style>
