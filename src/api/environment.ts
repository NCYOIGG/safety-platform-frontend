import request from './request'
import type { AlarmLevel, AlarmStatus, EnvironmentAlarm, EnvironmentDailyReport, EnvironmentDateQuery, EnvironmentHardwareMaterial, EnvironmentMeasurement, EnvironmentMetricCode, EnvironmentNotification, EnvironmentRule, EnvironmentRulePayload, EnvironmentSimulationResult, EnvironmentStatistic, EnvironmentStatisticsQuery, EnvironmentTrend, EnvironmentWeather, RealtimeEnvironment, SprinklerConfig, SprinklerDevice, SprinklerLink, SprinklerPlan, TrendGranularity } from '@/types/environment'

const base = '/api/resources/environment'

export const environmentApi = {
  realtime: (siteId: number) => request.get<never, RealtimeEnvironment>(`${base}/realtime`, { params: { siteId } }),
  measurements: (params: EnvironmentDateQuery) => request.get<never, EnvironmentMeasurement[]>(`${base}/measurements`, { params }),
  trends: (params: EnvironmentDateQuery & { metricCode: EnvironmentMetricCode; granularity: TrendGranularity }) => request.get<never, EnvironmentTrend>(`${base}/trends`, { params }),
  hardwareMaterials: () => request.get<never, EnvironmentHardwareMaterial[]>(`${base}/hardware-materials`),
  simulate: (siteId: number) => request.post<never, EnvironmentSimulationResult>(`${base}/simulation/run`, { siteId }),
  rules: (siteId: number) => request.get<never, EnvironmentRule[]>(`${base}/rules`, { params: { siteId } }),
  createRule: (data: EnvironmentRulePayload) => request.post<never, EnvironmentRule>(`${base}/rules`, data),
  updateRule: (id: number, data: EnvironmentRulePayload) => request.put<never, EnvironmentRule>(`${base}/rules/${id}`, data),
  alarms: (siteId: number, params?: { level?: AlarmLevel; status?: AlarmStatus }) => request.get<never, EnvironmentAlarm[]>(`${base}/alarms`, { params: { siteId, ...params } }),
  evaluateAlarms: (siteId: number) => request.post<never, EnvironmentAlarm[]>(`${base}/alarms/evaluate`, undefined, { params: { siteId } }),
  acknowledgeAlarm: (id: number) => request.post<never, EnvironmentAlarm>(`${base}/alarms/${id}/acknowledgement`),
  closeAlarm: (id: number) => request.post<never, EnvironmentAlarm>(`${base}/alarms/${id}/close`),
  sprinklers: async (siteId: number) => {
    const views = await request.get<never, Array<{ config: { deviceId: number; siteId: number; status: SprinklerDevice['status']; autoEnabled: boolean }; tasks: unknown[] }>>(`${base}/sprinklers`, { params: { siteId } })
    return views.map(view => ({ deviceId: view.config.deviceId, siteId: view.config.siteId, status: view.config.status, autoEnabled: view.config.autoEnabled, deviceName: `喷淋设备 ${view.config.deviceId}` }))
  },
  updateSprinklerConfig: (data: SprinklerConfig) => request.put<never, SprinklerConfig>(`${base}/sprinklers/config`, data),
  startSprinkler: (deviceId: number) => request.post(`${base}/sprinklers/${deviceId}/start`),
  stopSprinkler: (deviceId: number) => request.post(`${base}/sprinklers/${deviceId}/stop`),
  releaseSprinklerManual: (deviceId: number) => request.post(`${base}/sprinklers/${deviceId}/release-manual`),
  sprinklerLinks: (siteId: number) => request.get<never, SprinklerLink[]>(`${base}/sprinklers/links`, { params: { siteId } }),
  createSprinklerLink: (data: SprinklerLink) => request.post<never, SprinklerLink>(`${base}/sprinklers/links`, data),
  sprinklerPlans: (siteId: number) => request.get<never, SprinklerPlan[]>(`${base}/sprinklers/plans`, { params: { siteId } }),
  createSprinklerPlan: (data: SprinklerPlan) => request.post<never, SprinklerPlan>(`${base}/sprinklers/plans`, data),
  statistics: (params: EnvironmentStatisticsQuery) => request.get<never, EnvironmentStatistic[]>(`${base}/statistics`, { params }),
  dailyReports: (siteId: number) => request.get<never, EnvironmentDailyReport[]>(`${base}/daily-reports`, { params: { siteId } }),
  weather: (siteId: number) => request.get<never, EnvironmentWeather>(`${base}/weather`, { params: { siteId } }),
  notifications: (alarmId: number) => request.get<never, EnvironmentNotification[]>(`${base}/notifications`, { params: { alarmId } }),
  retryNotification: (id: number) => request.post(`${base}/notifications/${id}/retry`),
}
