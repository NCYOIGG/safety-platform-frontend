import type { CameraStream, PlaybackInfo } from '@/api/safety/camera'

export type CameraGridMode = 1 | 4
export type AiTaskLoadState = 'LOADING' | 'READY' | 'UNAVAILABLE' | 'RESTRICTED'

export interface CameraGridSlot {
  id: number
  camera?: CameraStream
  playback?: PlaybackInfo
  loading: boolean
  error?: string
}
