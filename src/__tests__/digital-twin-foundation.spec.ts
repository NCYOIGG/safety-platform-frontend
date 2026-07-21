import { describe, expect, it } from 'vitest'
import { createSceneModel, createStatusRing } from '@/components/digital-twin/sceneModels'
import type { SceneModelAsset, SceneObject } from '@/types/digitalTwin'

const assetCodes = [
  'TOWER_CRANE',
  'CONSTRUCTION_LIFT',
  'HIGH_FORMWORK',
  'DEEP_PIT',
  'ENVIRONMENT',
  'CAMERA',
  'SPRINKLER',
  'BUILDING_BLOCK',
  'SITE_ZONE',
  'SITE_ROAD',
  'SITE_FENCE',
  'SITE_GATE',
  'OFFICE_BLOCK',
  'MATERIAL_STACK',
  'EXCAVATION',
  'SAFETY_SIGN',
]

const deviceCodes = new Set([
  'TOWER_CRANE', 'CONSTRUCTION_LIFT', 'HIGH_FORMWORK', 'DEEP_PIT',
  'ENVIRONMENT', 'CAMERA', 'SPRINKLER',
])

function object(assetCode: string): SceneObject {
  const context = !deviceCodes.has(assetCode)
  const modelAsset: SceneModelAsset = {
    id: assetCodes.indexOf(assetCode) + 1,
    assetCode,
    assetName: assetCode,
    objectType: context ? 'CONTEXT' : 'DEVICE',
    modelKind: 'PROCEDURAL',
    previewColor: '#1677ff',
    defaultScaleX: 1,
    defaultScaleY: 1,
    defaultScaleZ: 1,
  }
  return {
    objectKey: assetCode,
    objectType: modelAsset.objectType,
    modelAsset,
    displayName: assetCode,
    positionX: 0,
    positionY: 0,
    positionZ: 0,
    rotationX: 0,
    rotationY: 0,
    rotationZ: 0,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
    layerCode: context ? 'CONTEXT' : 'DEVICE',
    visible: true,
    locked: false,
  }
}

describe('digital twin scene foundation', () => {
  it('builds a recognizable lightweight model for every seeded asset', () => {
    for (const code of assetCodes) {
      const model = createSceneModel(object(code))
      expect(model.name).toBe(code)
      expect(model.children.length).toBeGreaterThan(0)
      expect(model.userData.objectKey).toBe(code)
    }
  })

  it('adds a runtime status marker only to bound devices', () => {
    const deviceObject = object('ENVIRONMENT')
    deviceObject.device = {
      id: 7,
      deviceCode: 'ENV-7',
      deviceName: '环境站',
      siteId: 1,
      deviceTypeCode: 'ENVIRONMENT',
      deviceTypeName: '环境监测设备',
      enabledStatus: 'ENABLED',
      onlineStatus: 'OFFLINE',
      lastDataAt: '2026-07-20T17:00:00',
    }
    expect(createStatusRing(deviceObject)).not.toBeNull()
    expect(createStatusRing(object('SITE_ZONE'))).toBeNull()
  })

  it('marks a bound built-in demonstration device as a simulated runtime object', () => {
    const deviceObject = object('SPRINKLER')
    deviceObject.config = { builtInDemo: true, mockData: true }
    deviceObject.device = {
      id: 17,
      deviceCode: 'DEV-DT-SPRINKLER-SZ-001',
      deviceName: '示范雾炮喷淋 S1',
      siteId: 1,
      deviceTypeCode: 'SPRINKLER',
      deviceTypeName: '喷淋设备',
      enabledStatus: 'ENABLED',
      onlineStatus: 'OFFLINE',
    }
    expect(createStatusRing(deviceObject)).not.toBeNull()
  })
})
