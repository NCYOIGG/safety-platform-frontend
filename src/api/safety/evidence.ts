import request from '@/api/request'
import type { PageResult } from '@/types/api'

export type RiskType = 'NO_HELMET' | 'NO_SAFETY_VEST' | 'NO_MASK' | 'SMOKING' | 'OPEN_FLAME'
export type EvidenceStatus = 'PENDING_REVIEW' | 'CONFIRMED' | 'FALSE_POSITIVE'
export type EvidenceImageVariant = 'ORIGINAL' | 'ANNOTATED'
export type EvidenceSnapshotType = 'FIRST' | 'BEST' | 'LATEST'
export type EvidenceActivityStatus = 'ACTIVE' | 'ENDED'
export type EvidenceSubjectKind = 'PERSON' | 'FIRE_SOURCE' | 'REGION'

export interface EvidenceBoundingBox {
  order: number
  confidence: number
  x: number
  y: number
  width: number
  height: number
}

export interface EvidenceImage {
  variant: EvidenceImageVariant
  url: string
  sha256: string
  contentType: string
  sizeBytes: number
  width: number
  height: number
}

export interface EvidenceSnapshot {
  snapshotType: EvidenceSnapshotType
  detectedAt: string
  confidence: number
  originalImage: EvidenceImage
  annotatedImage?: EvidenceImage
  boundingBoxes: EvidenceBoundingBox[]
}

export interface RiskEvidence {
  id: number
  inferenceRecordId: number
  inferenceId: string
  cameraId: number
  deviceId: number
  deviceCode: string
  deviceName: string
  siteId: number
  siteName: string
  riskType: RiskType
  confidence: number
  targetCount: number
  modelVersion: string
  status: EvidenceStatus
  detectedAt: string
  occurrenceCount?: number
  firstDetectedAt?: string
  lastDetectedAt?: string
  activityStatus?: EvidenceActivityStatus
  subjectKind?: EvidenceSubjectKind
  snapshots?: EvidenceSnapshot[]
  originalImage: EvidenceImage
  annotatedImage?: EvidenceImage
  boundingBoxes: EvidenceBoundingBox[]
  reviewedBy?: number
  reviewedAt?: string
  reviewComment?: string
  version: number
  createdAt: string
  updatedAt: string
}

export interface EvidenceListParams {
  cameraId?: number
  siteId?: number
  riskType?: RiskType | ''
  status?: EvidenceStatus | ''
  page: number
  size: number
}

export interface ReviewEvidenceRequest {
  decision: 'CONFIRMED' | 'FALSE_POSITIVE'
  version: number
  comment?: string
}

export interface ReviewEvidenceResult {
  evidence: RiskEvidence
  alarmId?: number
}

export const evidenceApi = {
  list: (params: EvidenceListParams) =>
    request.get<never, PageResult<RiskEvidence>>('/api/safety/evidence', { params }),
  detail: (id: number) => request.get<never, RiskEvidence>(`/api/safety/evidence/${id}`),
  image: (id: number, variant: EvidenceImageVariant, snapshot?: EvidenceSnapshotType) =>
    request.get<never, Blob>(`/api/safety/evidence/${id}/image`, {
      params: { variant, ...(snapshot ? { snapshot } : {}) },
      responseType: 'blob',
    }),
  review: (id: number, data: ReviewEvidenceRequest) =>
    request.post<never, ReviewEvidenceResult>(`/api/safety/evidence/${id}/review`, data),
}
