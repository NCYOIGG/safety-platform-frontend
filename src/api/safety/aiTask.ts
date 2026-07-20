import request from '@/api/request'

export type AiTaskRuntimeStatus = 'STOPPED' | 'IDLE' | 'RUNNING' | 'ERROR'

export interface AiTask {
  id: number
  cameraId: number
  deviceId: number
  deviceCode: string
  cameraName: string
  siteId: number
  siteName: string
  enabled: boolean
  frameIntervalSeconds: number
  timeoutMs: number
  runtimeStatus: AiTaskRuntimeStatus
  totalFrames: number
  consecutiveFailures: number
  lastAttemptAt: string | null
  lastSuccessAt: string | null
  lastFailureAt: string | null
  lastError: string | null
  version: number
  updatedAt: string | null
}

export interface UpdateAiTaskRequest {
  frameIntervalSeconds: number
  timeoutMs: number
  version: number
}

export const aiTaskApi = {
  list: () => request.get<never, AiTask[]>('/api/safety/ai/tasks'),
  detail: (cameraId: number) =>
    request.get<never, AiTask>(`/api/safety/ai/tasks/${cameraId}`),
  update: (cameraId: number, data: UpdateAiTaskRequest) =>
    request.put<never, AiTask>(`/api/safety/ai/tasks/${cameraId}`, data),
  start: (cameraId: number) =>
    request.post<never, AiTask>(`/api/safety/ai/tasks/${cameraId}/start`),
  stop: (cameraId: number) =>
    request.post<never, AiTask>(`/api/safety/ai/tasks/${cameraId}/stop`),
}
