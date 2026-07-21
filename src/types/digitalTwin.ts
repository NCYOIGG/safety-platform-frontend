export type SceneObjectType = 'DEVICE' | 'CONTEXT'
export type SceneTransformMode = 'translate' | 'rotate' | 'scale'

export interface SceneModelAsset {
  id: number
  assetCode: string
  assetName: string
  deviceTypeCode?: string
  objectType: SceneObjectType
  modelKind: 'GLB' | 'PROCEDURAL'
  assetUrl?: string
  previewColor: string
  defaultScaleX: number
  defaultScaleY: number
  defaultScaleZ: number
  config?: Record<string, unknown>
}

export interface SceneDevice {
  id: number
  deviceCode: string
  deviceName: string
  siteId: number
  deviceTypeCode: string
  deviceTypeName: string
  installLocation?: string
  enabledStatus: string
  onlineStatus: string
  lastOnlineTime?: string
  lastHeartbeatAt?: string
  lastDataAt?: string
}

export interface SceneObject {
  id?: number
  objectKey: string
  objectType: SceneObjectType
  deviceId?: number
  device?: SceneDevice
  modelAsset: SceneModelAsset
  displayName: string
  positionX: number
  positionY: number
  positionZ: number
  rotationX: number
  rotationY: number
  rotationZ: number
  scaleX: number
  scaleY: number
  scaleZ: number
  layerCode: string
  visible: boolean
  locked: boolean
  config?: Record<string, unknown>
}

export interface SiteScene {
  id: number
  siteId: number
  siteName: string
  sceneName: string
  widthM: number
  depthM: number
  originLongitude?: number
  originLatitude?: number
  northOffsetDeg: number
  groundImageUrl?: string
  version: number
  publishedRevisionNo?: number
  updatedAt: string
  draftObjects: SceneObject[]
  publishedObjects: SceneObject[]
}

export interface SceneRevision {
  id: number
  revisionNo: number
  comment?: string
  createdBy?: number
  createdAt: string
  objectCount: number
}

export interface SceneObjectInput {
  objectKey: string
  objectType: SceneObjectType
  deviceId?: number
  modelAssetId: number
  displayName: string
  positionX: number
  positionY: number
  positionZ: number
  rotationX: number
  rotationY: number
  rotationZ: number
  scaleX: number
  scaleY: number
  scaleZ: number
  layerCode: string
  visible: boolean
  locked: boolean
  config?: Record<string, unknown>
}

export interface SceneTransform {
  positionX: number
  positionY: number
  positionZ: number
  rotationX: number
  rotationY: number
  rotationZ: number
  scaleX: number
  scaleY: number
  scaleZ: number
}
