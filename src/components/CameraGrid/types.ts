import type { CameraStream, PlaybackInfo } from '@/api/safety/camera'

export type CameraGridMode = 1 | 4

export interface CameraGridSlot {
  id: number
  camera?: CameraStream
  playback?: PlaybackInfo
  loading: boolean
  error?: string
}
