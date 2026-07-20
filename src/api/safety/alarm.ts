import request from '@/api/request'
import type { PageResult } from '@/types/api'
import type { RiskType } from './evidence'

export type RiskAlarmStatus = 'OPEN' | 'ACKNOWLEDGED' | 'CLOSED'

export interface RiskAlarmEvent {
  eventId: string
  evidenceId?: number
  eventType: 'OPENED' | 'EVIDENCE_MERGED' | 'ACKNOWLEDGED' | 'CLOSED'
  previousStatus?: RiskAlarmStatus
  currentStatus: RiskAlarmStatus
  targetCount?: number
  confidence?: number
  actorId?: number
  message?: string
  occurredAt: string
}

export interface RiskAlarm {
  id: number
  cameraId: number
  deviceId: number
  deviceCode: string
  deviceName: string
  siteId: number
  siteName: string
  riskType: RiskType
  status: RiskAlarmStatus
  highestConfidence: number
  maxTargetCount: number
  mergeCount: number
  firstDetectedAt: string
  lastDetectedAt: string
  acknowledgedBy?: number
  acknowledgedAt?: string
  closedBy?: number
  closedAt?: string
  evidenceIds: number[]
  events: RiskAlarmEvent[]
  version: number
  createdAt: string
  updatedAt: string
}

export interface AlarmListParams {
  cameraId?: number
  siteId?: number
  riskType?: RiskType | ''
  status?: RiskAlarmStatus | ''
  page: number
  size: number
}

export interface AlarmCommandRequest {
  version: number
  note?: string
}

export const alarmApi = {
  list: (params: AlarmListParams) =>
    request.get<never, PageResult<RiskAlarm>>('/api/safety/alarms', { params }),
  detail: (id: number) => request.get<never, RiskAlarm>(`/api/safety/alarms/${id}`),
  acknowledge: (id: number, data: AlarmCommandRequest) =>
    request.post<never, RiskAlarm>(`/api/safety/alarms/${id}/acknowledge`, data),
  close: (id: number, data: AlarmCommandRequest) =>
    request.post<never, RiskAlarm>(`/api/safety/alarms/${id}/close`, data),
}
