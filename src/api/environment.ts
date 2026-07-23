import axios from 'axios'
import request, { tokenStorage } from './request'
import type { ApiResponse } from '@/types/api'
import type { AlarmLevel, AlarmStatus, EnvironmentAlarm, EnvironmentDashboard, EnvironmentDailyReport, EnvironmentDateQuery, EnvironmentHardwareMaterial, EnvironmentMeasurement, EnvironmentMetricCode, EnvironmentNotification, EnvironmentRule, EnvironmentRulePayload, EnvironmentSimulationResult, EnvironmentStatistic, EnvironmentStatisticsQuery, EnvironmentTrend, EnvironmentWeather, RealtimeEnvironment, SprinklerConfig, SprinklerDevice, SprinklerExecutionTask, SprinklerLink, SprinklerLinkPayload, SprinklerPlan, SprinklerPlanPayload, SprinklerTaskRecord, TrendGranularity } from '@/types/environment'

const base = '/api/resources/environment'

export const environmentApi = {
  realtime: (siteId: number) => request.get<never, RealtimeEnvironment>(`${base}/realtime`, { params: { siteId } }),
  measurements: (params: EnvironmentDateQuery) => request.get<never, EnvironmentMeasurement[]>(`${base}/measurements`, { params }),
  trends: (params: EnvironmentDateQuery & { metricCode: EnvironmentMetricCode; granularity: TrendGranularity }) => request.get<never, EnvironmentTrend>(`${base}/trends`, { params }),
  dashboard: (params: EnvironmentDateQuery) => request.get<never, EnvironmentDashboard>(`${base}/dashboard`, { params }),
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
    const views = await request.get<never, Array<{ config: { deviceId: number; deviceName?: string; siteId: number; status: SprinklerDevice['status']; autoEnabled: boolean }; tasks: SprinklerTaskRecord[] }>>(`${base}/sprinklers`, { params: { siteId } })
    return views.map(view => ({ deviceId: view.config.deviceId, siteId: view.config.siteId, status: view.config.status, autoEnabled: view.config.autoEnabled, deviceName: view.config.deviceName || `喷淋设备 ${view.config.deviceId}`, tasks: view.tasks || [] }))
  },
  updateSprinklerConfig: (data: SprinklerConfig) => request.put<never, SprinklerConfig>(`${base}/sprinklers/config`, data),
  startSprinkler: (deviceId: number) => request.post(`${base}/sprinklers/${deviceId}/start`),
  stopSprinkler: (deviceId: number) => request.post(`${base}/sprinklers/${deviceId}/stop`),
  releaseSprinklerManual: (deviceId: number) => request.post(`${base}/sprinklers/${deviceId}/release-manual`),
  sprinklerTasks: (siteId: number) => request.get<never, SprinklerExecutionTask[]>(`${base}/sprinklers/tasks`, { params: { siteId } }),
  sprinklerLinks: (siteId: number) => request.get<never, SprinklerLink[]>(`${base}/sprinklers/links`, { params: { siteId } }),
  createSprinklerLink: (data: SprinklerLinkPayload) => request.post<never, SprinklerLink>(`${base}/sprinklers/links`, {
    monitorDeviceId: data.environmentDeviceId,
    sprinklerDeviceId: data.sprinklerDeviceId,
    enabled: data.enabled,
  }),
  sprinklerPlans: (siteId: number) => request.get<never, SprinklerPlan[]>(`${base}/sprinklers/plans`, { params: { siteId } }),
  createSprinklerPlan: (data: SprinklerPlanPayload) => request.post<never, SprinklerPlan>(`${base}/sprinklers/plans`, {
    deviceId: data.sprinklerDeviceId,
    commandType: data.action,
    executeTime: data.scheduleTime,
    enabled: data.enabled,
  }),
  statistics: (params: EnvironmentStatisticsQuery) => request.get<never, EnvironmentStatistic[]>(`${base}/statistics`, { params }),
  generateDailyStatistics: async (siteId: number, reportDate: string) => {
    const token = tokenStorage.get()
    const response = await axios.post<ApiResponse<unknown>>(`${import.meta.env.VITE_API_BASE_URL || ''}${base}/statistics/generate`, undefined, {
      params: { siteId, reportDate },
      withCredentials: true,
      timeout: 15000,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
    if (response.data.code !== 0) throw new Error(response.data.message)
    return response.data.data
  },
  dailyReports: (siteId: number) => request.get<never, EnvironmentDailyReport[]>(`${base}/daily-reports`, { params: { siteId } }),
  weather: (siteId: number) => request.get<never, EnvironmentWeather>(`${base}/weather`, { params: { siteId } }),
  notifications: (alarmId: number) => request.get<never, EnvironmentNotification[]>(`${base}/notifications`, { params: { alarmId } }),
  retryNotification: (id: number) => request.post(`${base}/notifications/${id}/retry`),
}
