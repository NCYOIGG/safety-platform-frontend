import type { PageResult } from '@/types/api'

export type DeviceMonitorType =
  | 'TOWER_CRANE'
  | 'CONSTRUCTION_LIFT'
  | 'HIGH_FORMWORK'
  | 'DEEP_PIT'

export type AlarmLevel = 'WARNING' | 'SERIOUS' | 'CRITICAL'
export type AlarmStatus = 'OPEN' | 'RECOVERED' | 'CLOSED'
export type CommandStatus = 'PENDING' | 'SENT' | 'SUCCEEDED' | 'FAILED' | 'TIMEOUT'

export interface MetricDefinition {
  code: string
  displayName: string
  valueType: 'DECIMAL' | 'INTEGER' | 'STRING' | 'BOOLEAN'
  unit: string
  minValue?: number
  maxValue?: number
  scale: number
  required: boolean
  allowedValues: string[]
}

export interface TelemetryLatest {
  deviceId: number
  siteId: number
  deviceCode: string
  deviceTypeCode: DeviceMonitorType
  messageId: string
  sequenceNo?: number
  deviceTimestamp: string
  receivedAt: string
  quality: string
  source: string
  payload: Record<string, unknown>
}

export interface TelemetryHistory extends TelemetryLatest {
  id: number
}

export interface DeviceRealtime {
  deviceId: number
  deviceCode: string
  deviceName: string
  siteId: number
  siteName: string
  deviceTypeCode: DeviceMonitorType
  deviceTypeName: string
  enabledStatus: string
  onlineStatus: string
  sessionId?: string
  connectionIp?: string
  connectedAt?: string
  lastHeartbeatAt?: string
  lastDataAt?: string
  latestTelemetry?: TelemetryLatest
}

export interface ConnectionEvent {
  id: number
  deviceId: number
  siteId: number
  deviceCode: string
  eventType: string
  sessionId?: string
  connectionIp?: string
  protocolVersion?: number
  reason?: string
  occurredAt: string
}

export interface AlarmEvent {
  id: number
  eventType: string
  level: AlarmLevel
  metricValue?: number
  message: string
  occurredAt: string
}

export interface DeviceAlarm {
  id: number
  deviceId: number
  siteId: number
  deviceCode: string
  metricCode: string
  level: AlarmLevel
  status: AlarmStatus
  peakValue?: number
  mergeCount: number
  source: string
  firstTriggeredAt: string
  lastTriggeredAt: string
  recoveredAt?: string
  acknowledgedAt?: string
  acknowledgedBy?: number
  closedAt?: string
  closedBy?: number
  events: AlarmEvent[]
}

export interface AlarmSummary {
  total: number
  open: number
  recovered: number
  closed: number
  warning: number
  serious: number
  critical: number
}

export interface ThresholdRule {
  id: number
  deviceId?: number
  siteId: number
  deviceTypeCode?: DeviceMonitorType
  metricCode: string
  warningMin?: number
  warningMax?: number
  seriousMin?: number
  seriousMax?: number
  criticalMin?: number
  criticalMax?: number
  continuousCount: number
  recoveryCount: number
  enabled: boolean
}

export interface ThresholdRuleRequest extends Omit<ThresholdRule, 'id'> {}

export interface DeviceCommand {
  id: number
  commandId: string
  deviceId: number
  siteId: number
  commandType: string
  parameters: Record<string, unknown>
  status: CommandStatus
  requestedBy?: number
  requestedAt: string
  sentAt?: string
  acknowledgedAt?: string
  timeoutAt?: string
  retryCount: number
  responseCode?: string
  responseMessage?: string
}

export interface MonitoringEvent {
  type: string
  deviceId?: number
  siteId?: number
  deviceCode?: string
  deviceTypeCode?: DeviceMonitorType
  occurredAt: string
  data: Record<string, unknown>
}

export type TelemetryPage = PageResult<TelemetryHistory>
export type AlarmPage = PageResult<DeviceAlarm>
export type ConnectionEventPage = PageResult<ConnectionEvent>
export type CommandPage = PageResult<DeviceCommand>
