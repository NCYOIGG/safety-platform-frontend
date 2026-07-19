import request from './request'
import type {
  AlarmPage,
  AlarmSummary,
  CommandPage,
  ConnectionEventPage,
  DeviceAlarm,
  DeviceCommand,
  DeviceMonitorType,
  DeviceRealtime,
  MetricDefinition,
  TelemetryPage,
  ThresholdRule,
  ThresholdRuleRequest,
} from '@/types/deviceMonitoring'

export const deviceMonitoringApi = {
  realtime: (deviceId: number) =>
    request.get<never, DeviceRealtime>(`/api/resources/monitoring/devices/${deviceId}/realtime`),
  metrics: (typeCode: DeviceMonitorType) =>
    request.get<never, MetricDefinition[]>(`/api/resources/monitoring/device-types/${typeCode}/metrics`),
  history: (deviceId: number, params: Record<string, unknown>) =>
    request.get<never, TelemetryPage>(`/api/resources/devices/${deviceId}/telemetry/history`, { params }),
  connectionEvents: (deviceId: number, params: Record<string, unknown>) =>
    request.get<never, ConnectionEventPage>(
      `/api/resources/monitoring/devices/${deviceId}/connection-events`,
      { params },
    ),
  alarms: (params: Record<string, unknown>) =>
    request.get<never, AlarmPage>('/api/resources/device-alarms', { params }),
  alarmSummary: (siteId: number) =>
    request.get<never, AlarmSummary>('/api/resources/device-alarms/summary', { params: { siteId } }),
  alarm: (id: number) => request.get<never, DeviceAlarm>(`/api/resources/device-alarms/${id}`),
  acknowledgeAlarm: (id: number) =>
    request.post<never, DeviceAlarm>(`/api/resources/device-alarms/${id}/acknowledge`),
  closeAlarm: (id: number) =>
    request.post<never, DeviceAlarm>(`/api/resources/device-alarms/${id}/close`),
  rules: (params: Record<string, unknown>) =>
    request.get<never, ThresholdRule[]>('/api/resources/device-threshold-rules', { params }),
  createRule: (data: ThresholdRuleRequest) =>
    request.post<never, ThresholdRule>('/api/resources/device-threshold-rules', data),
  updateRule: (id: number, data: ThresholdRuleRequest) =>
    request.put<never, ThresholdRule>(`/api/resources/device-threshold-rules/${id}`, data),
  setRuleEnabled: (id: number, enabled: boolean) =>
    request.patch<never, ThresholdRule>(`/api/resources/device-threshold-rules/${id}/enabled`, undefined, {
      params: { enabled },
    }),
  commands: (params: Record<string, unknown>) =>
    request.get<never, CommandPage>('/api/resources/device-commands', { params }),
  issueCommand: (
    deviceId: number,
    data: { commandType: string; parameters: Record<string, unknown>; timeoutSeconds: number },
  ) => request.post<never, DeviceCommand>(`/api/resources/devices/${deviceId}/commands`, data),
  retryCommand: (id: number) =>
    request.post<never, DeviceCommand>(`/api/resources/device-commands/${id}/retry`),
}
