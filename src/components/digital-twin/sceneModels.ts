import {
  BoxGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
} from 'three'
import type { MeshStandardMaterialParameters } from 'three'
import type { SceneObject } from '@/types/digitalTwin'
import type { DeviceMonitorType } from '@/types/deviceMonitoring'

interface MaterialOptions {
  transparent?: boolean
  opacity?: number
  metalness?: number
  roughness?: number
  emissive?: string
}

function material(color: string, options: MaterialOptions = {}) {
  const parameters: MeshStandardMaterialParameters = {
    color,
    roughness: options.roughness ?? 0.56,
    metalness: options.metalness ?? 0.12,
  }
  if (options.transparent != null) parameters.transparent = options.transparent
  if (options.opacity != null) parameters.opacity = options.opacity
  if (options.emissive) {
    parameters.emissive = options.emissive
    parameters.emissiveIntensity = 0.55
  }
  if (options.transparent) parameters.side = DoubleSide
  return new MeshStandardMaterial(parameters)
}

function box(
  group: Group,
  size: [number, number, number],
  position: [number, number, number],
  color: string,
  rotation: [number, number, number] = [0, 0, 0],
  options?: MaterialOptions,
) {
  const mesh = new Mesh(new BoxGeometry(...size), material(color, options))
  mesh.position.set(...position)
  mesh.rotation.set(...rotation)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function cylinder(
  group: Group,
  radius: number,
  height: number,
  position: [number, number, number],
  color: string,
  rotation: [number, number, number] = [0, 0, 0],
) {
  const mesh = new Mesh(new CylinderGeometry(radius, radius, height, 18), material(color, { metalness: 0.26 }))
  mesh.position.set(...position)
  mesh.rotation.set(...rotation)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function beacon(group: Group, position: [number, number, number], color = '#fb3b30') {
  const light = new Mesh(new SphereGeometry(0.18, 14, 10), material(color, { emissive: color, roughness: 0.2 }))
  light.position.set(...position)
  group.add(light)
}

function towerCrane(color: string) {
  const group = new Group()
  const steel = '#334155'
  const mastHeight = 34
  for (const x of [-1.15, 1.15]) {
    for (const z of [-1.15, 1.15]) box(group, [0.24, mastHeight, 0.24], [x, mastHeight / 2, z], color)
  }
  for (let y = 1.5; y < mastHeight; y += 3) {
    box(group, [2.5, 0.16, 0.16], [0, y, 1.15], steel)
    box(group, [2.5, 0.16, 0.16], [0, y, -1.15], steel)
    box(group, [0.16, 0.16, 2.5], [1.15, y, 0], steel)
    box(group, [0.16, 0.16, 2.5], [-1.15, y, 0], steel)
  }
  box(group, [4.4, 2.6, 3.8], [0, 35, 0], '#e7eef5')
  box(group, [2.1, 1.4, 3.86], [1.1, 35.25, 0], '#8dd8ff', [0, 0, 0], { metalness: 0.35 })
  box(group, [35, 0.85, 0.85], [14.7, 38, 0], color)
  box(group, [13, 1, 1], [-8.6, 37.8, 0], steel)
  box(group, [4.4, 2.3, 3], [-11.4, 36.5, 0], '#64748b')
  box(group, [1.5, 0.65, 1.7], [12, 37.2, 0], '#172033')
  cylinder(group, 0.06, 16, [12, 28.8, 0], '#e2e8f0')
  const hook = new Mesh(new TorusGeometry(0.45, 0.12, 8, 20, Math.PI * 1.65), material('#facc15', { metalness: 0.5 }))
  hook.position.set(12, 20.6, 0)
  hook.rotation.z = Math.PI * 0.2
  group.add(hook)
  beacon(group, [0, 39.1, 0])
  return group
}

function constructionLift(color: string) {
  const group = new Group()
  for (const x of [-1.45, 1.45]) {
    for (const z of [-0.7, 0.7]) cylinder(group, 0.11, 27, [x, 13.5, z], '#64748b')
  }
  for (let y = 1; y < 27; y += 2.5) {
    box(group, [3.1, 0.13, 0.13], [0, y, 0.7], '#94a3b8')
    box(group, [3.1, 0.13, 0.13], [0, y, -0.7], '#94a3b8')
  }
  const cage = new Group()
  cage.name = 'lift-cage'
  cage.userData.baseY = 8
  cage.position.y = 8
  box(cage, [4.8, 4.2, 3.8], [0, 0, 0], color)
  for (const x of [-1.55, -0.5, 0.5, 1.55]) box(cage, [0.08, 3.1, 0.08], [x, 0.1, 1.94], '#e2e8f0')
  box(cage, [3.9, 2.2, 0.05], [0, 0.3, 1.96], '#8dd8ff', [0, 0, 0], { transparent: true, opacity: 0.72 })
  const leftDoor = box(cage, [1.82, 2.8, 0.09], [-0.94, -0.1, 2.02], '#dbeafe', [0, 0, 0], { metalness: 0.34 })
  leftDoor.name = 'lift-door-left'
  leftDoor.userData.closedX = -0.94
  const rightDoor = box(cage, [1.82, 2.8, 0.09], [0.94, -0.1, 2.02], '#dbeafe', [0, 0, 0], { metalness: 0.34 })
  rightDoor.name = 'lift-door-right'
  rightDoor.userData.closedX = 0.94
  group.add(cage)
  box(group, [5.8, 0.48, 4.8], [0, 0.24, 0], '#334155')
  box(cage, [1.2, 0.7, 0.8], [2, 2.45, 0], '#172033')
  beacon(cage, [2, 2.95, 0])
  return group
}

function highFormwork(color: string) {
  const group = new Group()
  box(group, [5.2, 0.28, 5.2], [0, 0.14, 0], '#475569')
  for (const x of [-1.8, 0, 1.8]) {
    for (const z of [-1.8, 0, 1.8]) cylinder(group, 0.07, 3.2, [x, 1.72, z], '#94a3b8')
  }
  for (const y of [0.8, 1.7, 2.65]) {
    for (const z of [-1.8, 0, 1.8]) box(group, [4, 0.08, 0.08], [0, y, z], '#64748b')
    for (const x of [-1.8, 0, 1.8]) box(group, [0.08, 0.08, 4], [x, y, 0], '#64748b')
  }
  box(group, [2.2, 1.7, 0.8], [0, 2.1, 2.25], color)
  box(group, [1.7, 1.1, 0.04], [0, 2.15, 2.67], '#102a43')
  for (const x of [-0.55, 0, 0.55]) beacon(group, [x, 2.2, 2.71], x === 0 ? '#22c55e' : '#fde047')
  box(group, [5.5, 0.22, 5.5], [0, 3.38, 0], '#c99b62')
  return group
}

function deepPit(color: string) {
  const group = new Group()
  box(group, [9.6, 0.22, 7.6], [0, -1.85, 0], '#3f2a20')
  box(group, [9.6, 3.8, 0.35], [0, 0, -3.65], '#64748b')
  box(group, [9.6, 3.8, 0.35], [0, 0, 3.65], '#64748b')
  box(group, [0.35, 3.8, 7.6], [-4.65, 0, 0], '#64748b')
  box(group, [0.35, 3.8, 7.6], [4.65, 0, 0], '#64748b')
  for (const z of [-2.25, 0, 2.25]) {
    box(group, [9.1, 0.22, 0.28], [0, 0.85, z], '#94a3b8')
  }
  for (const x of [-3.8, -1.9, 0, 1.9, 3.8]) {
    box(group, [0.12, 3.25, 0.12], [x, -0.15, -3.88], color)
    box(group, [0.12, 3.25, 0.12], [x, -0.15, 3.88], color)
  }
  const water = box(group, [8.7, 0.08, 6.7], [0, -1.62, 0], '#38bdf8', [0, 0, 0], { transparent: true, opacity: 0.46, emissive: '#0ea5e9' })
  water.name = 'pit-water'
  water.userData.baseY = -1.62
  cylinder(group, 0.11, 5.1, [3.55, 1.05, 2.75], color)
  box(group, [1.45, 1.05, 0.78], [3.55, 2.65, 2.75], color)
  box(group, [1.05, 0.52, 0.04], [3.55, 2.68, 3.16], '#0f2942')
  beacon(group, [3.55, 3.32, 2.75], '#fb923c')
  return group
}

export function createDeviceMonitorModel(code: DeviceMonitorType, color: string) {
  const model = code === 'TOWER_CRANE'
    ? towerCrane(color)
    : code === 'CONSTRUCTION_LIFT'
      ? constructionLift(color)
      : code === 'HIGH_FORMWORK'
        ? highFormwork(color)
        : deepPit(color)
  model.name = `${code}-monitor-model`
  model.userData.deviceType = code
  return model
}

function environmentStation(color: string) {
  const group = new Group()
  cylinder(group, 0.14, 5.2, [0, 2.6, 0], '#64748b')
  box(group, [2.3, 1.4, 0.85], [0, 2.35, 0], color)
  box(group, [1.8, 0.78, 0.04], [0, 2.4, 0.45], '#102a43', [0, 0, 0], { emissive: '#0ea5e9' })
  box(group, [2.4, 0.1, 1.25], [-1.5, 4.15, 0], '#1e3a5f', [0, 0, -0.35], { metalness: 0.4 })
  cylinder(group, 0.04, 2.3, [0, 5.35, 0], '#94a3b8')
  const shield = new Mesh(new CylinderGeometry(0.42, 0.42, 0.75, 20), material('#f8fafc'))
  shield.position.set(0, 6.1, 0)
  group.add(shield)
  for (const x of [-0.68, 0, 0.68]) {
    const cup = new Mesh(new SphereGeometry(0.18, 12, 8), material('#334155', { metalness: 0.45 }))
    cup.position.set(x, 6.85, 0)
    group.add(cup)
  }
  box(group, [2, 0.28, 1.5], [0, 0.14, 0], '#334155')
  return group
}

function camera(color: string) {
  const group = new Group()
  cylinder(group, 0.13, 4.8, [0, 2.4, 0], '#64748b')
  box(group, [1.7, 0.14, 0.14], [0.72, 4.25, 0], '#64748b')
  box(group, [1.65, 0.82, 0.9], [1.55, 4.2, 0], color)
  const lens = cylinder(group, 0.3, 0.45, [2.48, 4.2, 0], '#111827', [0, 0, Math.PI / 2])
  lens.material = material('#111827', { metalness: 0.55, emissive: '#38bdf8' })
  box(group, [2.1, 0.12, 1.25], [1.5, 4.72, 0], '#e2e8f0')
  const cone = new Mesh(new ConeGeometry(2.8, 7.5, 28, 1, true), material('#60a5fa', { transparent: true, opacity: 0.1 }))
  cone.position.set(6.2, 4.2, 0)
  cone.rotation.z = -Math.PI / 2
  group.add(cone)
  box(group, [0.75, 0.35, 0.65], [0, 0.2, 0], '#334155')
  return group
}

function sprinkler(color: string) {
  const group = new Group()
  box(group, [3.2, 0.55, 2.3], [0, 0.75, 0], '#475569')
  for (const x of [-1.15, 1.15]) {
    for (const z of [-1, 1]) cylinder(group, 0.38, 0.28, [x, 0.42, z], '#172033', [Math.PI / 2, 0, 0])
  }
  cylinder(group, 0.14, 3.4, [0, 2.5, 0], color)
  const barrel = cylinder(group, 0.48, 3.2, [0.8, 4.1, 0], color, [0, 0, Math.PI / 2])
  barrel.material = material(color, { metalness: 0.38 })
  cylinder(group, 0.65, 0.35, [2.45, 4.1, 0], '#dbeafe', [0, 0, Math.PI / 2])
  const mist = new Mesh(new ConeGeometry(3.4, 7, 30, 1, true), material('#67e8f9', { transparent: true, opacity: 0.13 }))
  mist.position.set(6.1, 4.1, 0)
  mist.rotation.z = -Math.PI / 2
  group.add(mist)
  beacon(group, [-1, 1.35, 0])
  return group
}

function buildingBlock(color: string) {
  const group = new Group()
  const concrete = color || '#94a3b8'
  for (let floor = 0; floor <= 6; floor += 1) {
    const y = floor * 2.7
    box(group, [16, 0.25, 12], [0, y + 0.12, 0], floor === 0 ? '#64748b' : '#cbd5e1')
    if (floor < 6) {
      for (const x of [-7.2, 0, 7.2]) for (const z of [-5.2, 5.2]) box(group, [0.35, 2.6, 0.35], [x, y + 1.45, z], concrete)
    }
  }
  box(group, [3.4, 17, 3.2], [-3.2, 8.5, -1], '#94a3b8')
  for (const z of [-6.08, 6.08]) box(group, [16.2, 16.2, 0.08], [0, 8.1, z], '#16a34a', [0, 0, 0], { transparent: true, opacity: 0.28 })
  for (const x of [-8.08, 8.08]) box(group, [0.08, 16.2, 12.2], [x, 8.1, 0], '#16a34a', [0, 0, 0], { transparent: true, opacity: 0.28 })
  box(group, [17, 0.22, 0.22], [0, 16.4, 6.2], '#facc15')
  return group
}

function siteZone(color: string) {
  const group = new Group()
  const mesh = new Mesh(new PlaneGeometry(14, 10), material(color, { transparent: true, opacity: 0.2 }))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.035
  group.add(mesh)
  box(group, [14, 0.08, 0.12], [0, 0.09, -5], '#facc15')
  box(group, [14, 0.08, 0.12], [0, 0.09, 5], '#facc15')
  box(group, [0.12, 0.08, 10], [-7, 0.09, 0], '#facc15')
  box(group, [0.12, 0.08, 10], [7, 0.09, 0], '#facc15')
  return group
}

function siteRoad(color: string) {
  const group = new Group()
  box(group, [22, 0.09, 6], [0, 0.045, 0], color, [0, 0, 0], { roughness: 0.96 })
  box(group, [22, 0.16, 0.22], [0, 0.12, -3.05], '#d1d5db')
  box(group, [22, 0.16, 0.22], [0, 0.12, 3.05], '#d1d5db')
  for (let x = -9.5; x <= 9.5; x += 3.2) box(group, [1.65, 0.035, 0.12], [x, 0.11, 0], '#facc15')
  return group
}

function siteFence(color: string) {
  const group = new Group()
  for (let x = -9; x <= 9; x += 3) {
    box(group, [2.9, 2.45, 0.12], [x, 1.22, 0], color)
    box(group, [0.12, 2.7, 0.24], [x - 1.5, 1.35, 0], '#f8fafc')
    box(group, [2.9, 0.12, 0.16], [x, 2.1, 0.08], '#38bdf8')
  }
  return group
}

function siteGate(color: string) {
  const group = new Group()
  box(group, [1.1, 5.8, 1.1], [-6.2, 2.9, 0], color)
  box(group, [1.1, 5.8, 1.1], [6.2, 2.9, 0], color)
  box(group, [13.5, 1.1, 1.2], [0, 5.35, 0], color)
  box(group, [8.2, 0.58, 0.08], [0, 5.35, 0.64], '#f8fafc')
  for (const x of [-5.1, -3.8, 3.8, 5.1]) box(group, [0.12, 2.4, 0.12], [x, 1.2, 0], '#e2e8f0')
  box(group, [4.2, 0.14, 0.18], [-3.1, 1.1, 0], '#ef4444', [0, 0, -0.18])
  box(group, [2.4, 2.4, 2.4], [7.9, 1.2, 0], '#e2e8f0')
  box(group, [1.7, 1.1, 0.04], [7.9, 1.55, 1.22], '#8dd8ff')
  return group
}

function officeBlock(color: string) {
  const group = new Group()
  box(group, [18, 5.8, 7], [0, 2.9, 0], color)
  box(group, [18.4, 0.28, 7.4], [0, 5.94, 0], '#2563eb')
  box(group, [2.2, 3.2, 0.12], [-5.8, 1.7, 3.56], '#475569')
  for (const x of [-2.5, 1, 4.5]) {
    box(group, [2.3, 1.45, 0.08], [x, 3.4, 3.57], '#8dd8ff', [0, 0, 0], { metalness: 0.25 })
    box(group, [0.08, 1.5, 2.3], [9.04, 3.4, x / 1.5], '#8dd8ff')
  }
  box(group, [3.2, 0.18, 1.2], [-5.8, 3.45, 4], '#2563eb')
  box(group, [3.2, 0.22, 2.8], [7.2, 5.9, 0], '#64748b')
  return group
}

function materialStack() {
  const group = new Group()
  box(group, [11, 0.16, 7], [0, 0.08, 0], '#d1d5db')
  for (const z of [-2.2, 0, 2.2]) {
    for (let y = 0; y < 4; y += 1) box(group, [8, 0.34, 0.5], [0, 0.45 + y * 0.48, z], y % 2 ? '#92400e' : '#b45309')
  }
  for (const x of [-4.2, 4.2]) for (const z of [-2.8, 2.8]) cylinder(group, 0.09, 2.6, [x, 1.3, z], '#facc15')
  box(group, [9.5, 0.12, 6.5], [0, 2.85, 0], '#2563eb', [0, 0, 0], { transparent: true, opacity: 0.6 })
  return group
}

function excavation() {
  const group = new Group()
  box(group, [24, 0.12, 18], [0, 0.06, 0], '#78350f')
  box(group, [22, 0.08, 16], [0, 0.14, 0], '#451a03')
  for (const x of [-11.5, 11.5]) box(group, [0.55, 3.2, 18], [x, 1.6, 0], '#92400e', [0, 0, x < 0 ? -0.12 : 0.12])
  for (const z of [-8.5, 8.5]) box(group, [24, 3.2, 0.55], [0, 1.6, z], '#92400e', [z < 0 ? 0.12 : -0.12, 0, 0])
  for (let x = -10; x <= 10; x += 4) {
    for (const z of [-9.4, 9.4]) cylinder(group, 0.06, 1.25, [x, 3.25, z], '#facc15')
  }
  for (let z = -7; z <= 7; z += 3.5) {
    for (const x of [-12.4, 12.4]) cylinder(group, 0.06, 1.25, [x, 3.25, z], '#facc15')
  }
  box(group, [24.8, 0.08, 0.08], [0, 3.75, -9.4], '#facc15')
  box(group, [24.8, 0.08, 0.08], [0, 3.75, 9.4], '#facc15')
  return group
}

function safetySign(color: string) {
  const group = new Group()
  cylinder(group, 0.1, 3.4, [-2, 1.7, 0], '#64748b')
  cylinder(group, 0.1, 3.4, [2, 1.7, 0], '#64748b')
  box(group, [5.2, 2.8, 0.18], [0, 3.4, 0], color)
  for (const x of [-1.6, -0.55, 0.55, 1.6]) box(group, [0.8, 1.55, 0.03], [x, 3.25, 0.11], x % 1 === 0 ? '#f8fafc' : '#fde047')
  box(group, [5.6, 0.2, 1.6], [0, 0.1, 0], '#475569')
  return group
}

function contextModel(code: string, color: string) {
  if (code === 'SITE_ZONE') return siteZone(color)
  if (code === 'SITE_ROAD') return siteRoad(color)
  if (code === 'SITE_FENCE') return siteFence(color)
  if (code === 'SITE_GATE') return siteGate(color)
  if (code === 'OFFICE_BLOCK') return officeBlock(color)
  if (code === 'MATERIAL_STACK') return materialStack()
  if (code === 'EXCAVATION') return excavation()
  if (code === 'SAFETY_SIGN') return safetySign(color)
  return buildingBlock(color)
}

export function createSceneModel(object: SceneObject) {
  const code = object.modelAsset.assetCode
  const color = object.modelAsset.previewColor || '#1677ff'
  const model = object.objectType === 'CONTEXT'
    ? contextModel(code, color)
    : code === 'TOWER_CRANE'
      ? towerCrane(color)
      : code === 'CONSTRUCTION_LIFT'
        ? constructionLift(color)
        : code === 'HIGH_FORMWORK'
          ? highFormwork(color)
          : code === 'DEEP_PIT'
            ? deepPit(color)
            : code === 'ENVIRONMENT'
              ? environmentStation(color)
              : code === 'CAMERA'
                ? camera(color)
                : sprinkler(color)
  model.name = object.displayName
  model.userData.objectKey = object.objectKey
  return model
}

export function createStatusRing(object: SceneObject) {
  if (!object.device) return null
  const hasLiveEvidence = Boolean(object.device.lastHeartbeatAt || object.device.lastDataAt)
  const mockData = Boolean(object.config?.mockData)
  const statusColor = object.device.enabledStatus !== 'ENABLED'
    ? '#94a3b8'
    : hasLiveEvidence && object.device.onlineStatus === 'ONLINE'
      ? '#22c55e'
      : hasLiveEvidence
        ? '#f59e0b'
        : mockData
          ? '#8b5cf6'
          : '#3b82f6'
  const ring = new Mesh(new TorusGeometry(2.2, 0.16, 8, 42), material(statusColor, { emissive: statusColor }))
  ring.rotation.x = Math.PI / 2
  ring.position.y = 0.14
  return ring
}

export function createLabel(text: string, selected = false) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const context = canvas.getContext('2d')!
  context.fillStyle = selected ? 'rgba(22,119,255,.96)' : 'rgba(15,35,58,.88)'
  context.beginPath()
  context.roundRect(6, 6, 500, 84, 14)
  context.fill()
  context.fillStyle = '#ffffff'
  context.font = '600 30px Microsoft YaHei, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text.length > 18 ? `${text.slice(0, 18)}…` : text, 256, 49)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = 'srgb'
  const sprite = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthTest: false }))
  sprite.scale.set(12, 2.25, 1)
  sprite.position.set(0, objectLabelHeight(text), 0)
  sprite.renderOrder = 50
  return sprite
}

function objectLabelHeight(text: string) {
  return text.includes('塔吊') ? 43
    : text.includes('升降') ? 30
      : text.includes('主体') ? 20
        : text.includes('围挡') || text.includes('道路') || text.includes('警戒区') ? 4
          : text.includes('办公') || text.includes('教育') ? 9
            : 8
}

export function selectionColor(color: string) {
  return new Color(color).offsetHSL(0, 0.08, 0.08)
}
