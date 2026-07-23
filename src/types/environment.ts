export type EnvironmentMetricCode = 'PM25' | 'PM10' | 'NOISE' | 'TEMPERATURE' | 'HUMIDITY'
export type TrendGranularity = 'HOUR' | 'DAY'
export type AlarmLevel = 'WARNING' | 'SERIOUS' | 'CRITICAL'
export type AlarmStatus = 'OPEN' | 'RECOVERED' | 'CLOSED'
export type SprinklerStatus = 'OFF' | 'AUTO_ON' | 'MANUAL_ON' | 'MANUAL_OFF' | 'STOP_PENDING'

export interface EnvironmentMeasurement {
  id: number
  siteId: number
  deviceId: number
  pm25: number
  pm10: number
  noise: number
  temperature: number
  humidity: number
  source: string
  collectedAt: string
}

export interface RealtimeEnvironment { siteId: number; measurement: EnvironmentMeasurement | null }
export interface EnvironmentTrendPoint { time: string; value: number }
export interface EnvironmentTrend { siteId: number; metricCode: EnvironmentMetricCode; granularity: TrendGranularity; points: EnvironmentTrendPoint[] }
export interface EnvironmentHardwareMaterial { sequence: number; scene: string; pm25: number; pm10: number; noise: number; temperature: number; humidity: number }
export interface EnvironmentSimulationResult { siteId: number; generatedCount: number; measurements: EnvironmentMeasurement[] }
export type EnvironmentQualityLevel = 'EXCELLENT' | 'GOOD' | 'LIGHT_POLLUTION' | 'MODERATE_POLLUTION' | 'HEAVY_POLLUTION' | 'SEVERE_POLLUTION'
export interface EnvironmentDashboardMetric { metricCode: EnvironmentMetricCode; currentValue: number; minimumValue: number; maximumValue: number; averageValue: number }
export interface EnvironmentQualityDistribution { qualityLevel: EnvironmentQualityLevel; sampleCount: number }
export interface EnvironmentDailyQuality { date: string; qualityLevel: EnvironmentQualityLevel; averagePm25: number }
export interface EnvironmentDashboard { siteId: number; startAt?: string; endAt?: string; metrics: EnvironmentDashboardMetric[]; qualityDistribution: EnvironmentQualityDistribution[]; dailyQuality: EnvironmentDailyQuality[] }

export interface EnvironmentRule { id: number; siteId: number; metricCode: EnvironmentMetricCode; warningValue: number; seriousValue: number; criticalValue: number; continuousCount: number; recoveryCount: number; sprinklerEnabled: boolean; enabled: boolean }
export type EnvironmentRulePayload = Omit<EnvironmentRule, 'id'>
export interface AlarmEvent { id: number; eventType: string; level: AlarmLevel; metricValue: number; message: string; occurredAt: string }
export interface EnvironmentAlarm { id: number; siteId: number; metricCode: EnvironmentMetricCode; level: AlarmLevel; status: AlarmStatus; peakValue: number; mergeCount: number; firstTriggeredAt: string; lastTriggeredAt: string; recoveredAt?: string; acknowledgedAt?: string; acknowledgedBy?: number; closedAt?: string; closedBy?: number; events: AlarmEvent[] }

export interface SprinklerTaskRecord {
  id?: number
  deviceId?: number
  commandType?: string
  action?: string
  status?: SprinklerStatus | string
  executedAt?: string
  createdAt?: string
  message?: string
  [key: string]: unknown
}

export type SprinklerExecutionTaskType = 'MANUAL_START' | 'MANUAL_STOP' | 'AUTO_START' | 'AUTO_STOP_DELAY' | 'SCHEDULE_START' | 'SCHEDULE_STOP'
export type SprinklerExecutionTaskStatus = 'PENDING' | 'EXECUTED'
export interface SprinklerExecutionTask { id: number; deviceId: number; alarmId?: number | null; taskType: SprinklerExecutionTaskType; status: SprinklerExecutionTaskStatus; reason?: string | null; scheduledAt?: string | null; executedAt?: string | null }

export interface SprinklerDevice { deviceId: number; deviceName?: string; siteId: number; status: SprinklerStatus; autoEnabled: boolean; updatedAt?: string; tasks?: SprinklerTaskRecord[] }
export interface SprinklerConfig { deviceId: number; autoEnabled: boolean; controlMetric: EnvironmentMetricCode; startThreshold: number; stopThreshold: number; stopDelaySeconds: number }
export interface SprinklerLink { id?: number; siteId?: number; monitorDeviceId: number; sprinklerDeviceId: number; enabled: boolean }
export interface SprinklerPlan { id?: number; siteId?: number; deviceId: number; commandType: 'START' | 'STOP'; executeTime: string; enabled: boolean; lastExecutedAt?: string }
export interface SprinklerLinkPayload { environmentDeviceId: number; sprinklerDeviceId: number; enabled: boolean }
export interface SprinklerPlanPayload { sprinklerDeviceId: number; action: 'START' | 'STOP'; scheduleTime: string; enabled: boolean }
export interface EnvironmentStatistic { metricCode: EnvironmentMetricCode; time: string; maxValue: number; minValue: number; averageValue: number; sampleCount: number }
export interface EnvironmentDailyReport { id: number; siteId: number; reportDate: string; summary?: string; createdAt?: string; [key: string]: unknown }
export interface EnvironmentWeather { temperature: number; humidity: number; windSpeed?: number; windLevel?: string; description?: string; source?: string; cachedAt?: string; degraded?: boolean }
export type EnvironmentNotificationStatus = 'SENT' | 'FAILED' | 'GAVE_UP'
export interface EnvironmentNotification { id: number; alarmId: number; channel?: string; recipient?: string; status?: EnvironmentNotificationStatus; sentAt?: string | null; failureReason?: string | null; createdAt?: string }

export interface EnvironmentDateQuery { siteId: number; startAt?: string; endAt?: string }
export interface EnvironmentStatisticsQuery extends EnvironmentDateQuery { type: TrendGranularity }
