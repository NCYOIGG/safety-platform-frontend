import request from '@/api/request'
import type { PageResult } from '@/types/api'

export type EnabledStatus = 'ENABLED' | 'DISABLED'
export type StreamStatus = 'ONLINE' | 'OFFLINE'
export type CameraSourceMode = 'MANAGED_RTMP' | 'CUSTOM'

export interface CameraStream {
  id: number
  deviceId: number
  deviceCode: string
  deviceName: string
  siteId: number
  siteName: string
  streamKey: string
  sourceMode: CameraSourceMode
  playbackUrl: string
  enabledStatus: EnabledStatus
  streamStatus: StreamStatus
  lastCheckedAt?: string
  lastError?: string
  version: number
  createdAt: string
  updatedAt: string
}

export interface CameraListParams {
  siteId?: number
  enabledStatus?: EnabledStatus | ''
  streamStatus?: StreamStatus | ''
  page: number
  size: number
}

export interface CreateCameraRequest {
  deviceId: number
  streamKey: string
  sourceMode: CameraSourceMode
  sourceUrl?: string
  enabledStatus: EnabledStatus
}

export interface UpdateCameraRequest {
  deviceId: number
  streamKey: string
  sourceMode: CameraSourceMode
  sourceUrl?: string
  enabledStatus: EnabledStatus
  version: number
}

export interface ConnectivityResult {
  id: number
  playbackUrl: string
  streamStatus: StreamStatus
  lastCheckedAt: string
  lastError?: string
  version: number
}

export interface PlaybackInfo {
  cameraId: number
  cameraName: string
  siteId: number
  siteName: string
  playbackUrl: string
  enabledStatus: EnabledStatus
  streamStatus: StreamStatus
}

export interface MediaConfig {
  publishServerUrl: string
}

export const cameraApi = {
  list: (params: CameraListParams) =>
    request.get<never, PageResult<CameraStream>>('/api/safety/cameras', { params }),
  detail: (id: number) => request.get<never, CameraStream>(`/api/safety/cameras/${id}`),
  create: (data: CreateCameraRequest) =>
    request.post<never, CameraStream>('/api/safety/cameras', data),
  update: (id: number, data: UpdateCameraRequest) =>
    request.put<never, CameraStream>(`/api/safety/cameras/${id}`, data),
  check: (id: number) => request.post<never, ConnectivityResult>(`/api/safety/cameras/${id}/check`),
  playback: (id: number) => request.get<never, PlaybackInfo>(`/api/safety/cameras/${id}/playback`),
  mediaConfig: () => request.get<never, MediaConfig>('/api/safety/media/config'),
}
