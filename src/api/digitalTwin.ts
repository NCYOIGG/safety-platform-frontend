import request from './request'
import type {
  SceneModelAsset,
  SceneObjectInput,
  SceneRevision,
  SiteScene,
} from '@/types/digitalTwin'

export const digitalTwinApi = {
  sceneForSite: (siteId: number) =>
    request.get<never, SiteScene>(`/api/resources/scenes/sites/${siteId}`),
  assets: () =>
    request.get<never, SceneModelAsset[]>('/api/resources/scenes/model-assets'),
  updateSettings: (
    sceneId: number,
    data: {
      sceneName: string
      widthM: number
      depthM: number
      originLongitude?: number
      originLatitude?: number
      northOffsetDeg: number
      groundImageUrl?: string
      expectedVersion: number
    },
  ) => request.put<never, SiteScene>(`/api/resources/scenes/${sceneId}`, data),
  replaceObjects: (sceneId: number, expectedVersion: number, objects: SceneObjectInput[]) =>
    request.put<never, SiteScene>(`/api/resources/scenes/${sceneId}/objects`, {
      expectedVersion,
      objects,
    }),
  publish: (sceneId: number, expectedVersion: number, comment?: string) =>
    request.post<never, SiteScene>(`/api/resources/scenes/${sceneId}/publish`, {
      expectedVersion,
      comment,
    }),
  revisions: (sceneId: number) =>
    request.get<never, SceneRevision[]>(`/api/resources/scenes/${sceneId}/revisions`),
  rollback: (sceneId: number, expectedVersion: number, revisionNo: number) =>
    request.post<never, SiteScene>(`/api/resources/scenes/${sceneId}/rollback`, {
      expectedVersion,
      revisionNo,
    }),
}
