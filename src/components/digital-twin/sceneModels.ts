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
import type { SceneObject } from '@/types/digitalTwin'

function material(color: string, options?: { transparent?: boolean; opacity?: number; metalness?: number }) {
  return new MeshStandardMaterial({
    color,
    roughness: 0.58,
    metalness: options?.metalness ?? 0.15,
    transparent: options?.transparent,
    opacity: options?.opacity,
    side: options?.transparent ? DoubleSide : undefined,
  })
}

function box(group: Group, size: [number, number, number], position: [number, number, number], color: string) {
  const mesh = new Mesh(new BoxGeometry(...size), material(color))
  mesh.position.set(...position)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function cylinder(group: Group, radius: number, height: number, position: [number, number, number], color: string) {
  const mesh = new Mesh(new CylinderGeometry(radius, radius, height, 16), material(color, { metalness: 0.28 }))
  mesh.position.set(...position)
  mesh.castShadow = true
  group.add(mesh)
  return mesh
}

function towerCrane(color: string) {
  const group = new Group()
  const dark = '#334155'
  box(group, [2.3, 32, 2.3], [0, 16, 0], color)
  for (let y = 2; y < 32; y += 4) {
    box(group, [3.1, 0.18, 0.18], [0, y, 1.15], dark)
    box(group, [3.1, 0.18, 0.18], [0, y, -1.15], dark)
  }
  box(group, [4, 2.5, 3.4], [0, 33.2, 0], '#e2e8f0')
  box(group, [32, 1.15, 1.15], [12, 36, 0], color)
  box(group, [12, 1.4, 1.4], [-8, 35.8, 0], '#475569')
  box(group, [4, 2, 2.5], [-11, 34.7, 0], '#64748b')
  box(group, [1.2, 0.6, 1.5], [10, 35.1, 0], '#0f172a')
  cylinder(group, 0.07, 15, [10, 27.3, 0], '#dbeafe')
  const hook = new Mesh(new TorusGeometry(0.42, 0.12, 8, 18, Math.PI * 1.6), material('#facc15'))
  hook.position.set(10, 19.6, 0)
  hook.rotation.z = Math.PI * 0.2
  group.add(hook)
  return group
}

function constructionLift(color: string) {
  const group = new Group()
  cylinder(group, 0.22, 26, [-1.5, 13, 0], '#64748b')
  cylinder(group, 0.22, 26, [1.5, 13, 0], '#64748b')
  for (let y = 2; y < 26; y += 3) box(group, [3.3, 0.16, 0.18], [0, y, 0], '#94a3b8')
  box(group, [4.5, 4, 3.8], [0, 8, 0], color)
  box(group, [3.4, 2.3, 0.08], [0, 8.2, 1.94], '#bfdbfe')
  box(group, [5.5, 0.5, 4.8], [0, 0.25, 0], '#334155')
  return group
}

function highFormwork(color: string) {
  const group = new Group()
  box(group, [3.8, 0.35, 3.8], [0, 0.18, 0], '#475569')
  cylinder(group, 0.12, 2.8, [-1.25, 1.55, -1.25], '#94a3b8')
  cylinder(group, 0.12, 2.8, [1.25, 1.55, -1.25], '#94a3b8')
  cylinder(group, 0.12, 2.8, [-1.25, 1.55, 1.25], '#94a3b8')
  cylinder(group, 0.12, 2.8, [1.25, 1.55, 1.25], '#94a3b8')
  box(group, [2.4, 1.8, 1], [0, 2, 0], color)
  for (const x of [-0.7, 0, 0.7]) {
    const node = new Mesh(new SphereGeometry(0.16, 12, 8), material('#fde047'))
    node.position.set(x, 2, 0.55)
    group.add(node)
  }
  return group
}

function deepPit(color: string) {
  const group = new Group()
  const well = new Mesh(new CylinderGeometry(1.15, 1.15, 0.8, 24, 1, true), material('#475569'))
  well.position.y = 0.4
  group.add(well)
  cylinder(group, 0.14, 3.5, [0, 2.15, 0], color)
  box(group, [1.5, 1.1, 0.8], [0, 3.3, 0], color)
  const beacon = new Mesh(new SphereGeometry(0.25, 16, 10), material('#fb923c'))
  beacon.position.y = 4.05
  group.add(beacon)
  return group
}

function environmentStation(color: string) {
  const group = new Group()
  cylinder(group, 0.16, 4.5, [0, 2.25, 0], '#64748b')
  box(group, [2.2, 1.25, 0.75], [0, 2.4, 0], color)
  box(group, [1.7, 0.65, 0.06], [0, 2.45, 0.41], '#0f172a')
  cylinder(group, 0.05, 2.5, [0, 4.7, 0], '#94a3b8')
  const shield = new Mesh(new CylinderGeometry(0.42, 0.42, 0.7, 18), material('#f8fafc'))
  shield.position.set(0, 5.7, 0)
  group.add(shield)
  for (const x of [-0.65, 0, 0.65]) {
    const cup = new Mesh(new SphereGeometry(0.18, 12, 8), material('#334155'))
    cup.position.set(x, 6.3, 0)
    group.add(cup)
  }
  return group
}

function camera(color: string) {
  const group = new Group()
  cylinder(group, 0.14, 4, [0, 2, 0], '#64748b')
  box(group, [1.5, 0.15, 0.15], [0.65, 3.7, 0], '#64748b')
  box(group, [1.5, 0.75, 0.8], [1.45, 3.65, 0], color)
  cylinder(group, 0.28, 0.35, [2.25, 3.65, 0], '#111827').rotation.z = Math.PI / 2
  const cone = new Mesh(
    new ConeGeometry(2.2, 5.5, 24, 1, true),
    material(color, { transparent: true, opacity: 0.12 }),
  )
  cone.position.set(4.9, 3.65, 0)
  cone.rotation.z = -Math.PI / 2
  group.add(cone)
  return group
}

function sprinkler(color: string) {
  const group = new Group()
  cylinder(group, 1.15, 1.2, [0, 0.6, 0], '#475569')
  cylinder(group, 0.16, 3.8, [0, 2.5, 0], color)
  const barrel = cylinder(group, 0.45, 2.8, [0, 4.3, 0], color)
  barrel.rotation.z = Math.PI / 2
  const mist = new Mesh(
    new ConeGeometry(2.8, 5.5, 24, 1, true),
    material('#67e8f9', { transparent: true, opacity: 0.15 }),
  )
  mist.position.set(4, 4.3, 0)
  mist.rotation.z = -Math.PI / 2
  group.add(mist)
  return group
}

function contextModel(code: string, color: string) {
  const group = new Group()
  if (code === 'SITE_ZONE') {
    const mesh = new Mesh(new PlaneGeometry(14, 10), material(color, { transparent: true, opacity: 0.35 }))
    mesh.rotation.x = -Math.PI / 2
    mesh.position.y = 0.04
    group.add(mesh)
  } else if (code === 'SITE_ROAD') {
    box(group, [22, 0.08, 6], [0, 0.04, 0], color)
    for (let x = -9; x <= 9; x += 3) box(group, [1.5, 0.03, 0.12], [x, 0.1, 0], '#f8fafc')
  } else {
    box(group, [16, 16, 12], [0, 8, 0], color)
    for (let y = 2; y < 16; y += 3) box(group, [16.1, 0.08, 12.1], [0, y, 0], '#cbd5e1')
  }
  return group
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
  const statusColor = object.device.enabledStatus !== 'ENABLED'
    ? '#94a3b8'
    : object.device.onlineStatus === 'ONLINE' && hasLiveEvidence
      ? '#22c55e'
      : hasLiveEvidence
        ? '#f59e0b'
        : '#3b82f6'
  const ring = new Mesh(new TorusGeometry(2.2, 0.18, 8, 40), material(statusColor))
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
  return text.includes('塔吊') ? 43 : text.includes('升降') ? 30 : text.includes('建筑') ? 19 : 8
}

export function selectionColor(color: string) {
  return new Color(color).offsetHSL(0, 0.08, 0.08)
}
