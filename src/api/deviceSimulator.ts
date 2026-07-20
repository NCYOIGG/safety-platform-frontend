import request from './request'

export type DeviceSimulatorState = 'RUNNING' | 'STOPPED' | 'UNAVAILABLE' | 'ERROR'

export interface DeviceSimulatorStatus {
  available: boolean
  state: DeviceSimulatorState
  processId?: number
  deviceCode?: string
  deviceType?: string
  host?: string
  port?: number
  telemetryMs?: number
  message: string
}

export const deviceSimulatorApi = {
  status: () =>
    request.get<never, DeviceSimulatorStatus>('/api/resources/device-simulator/status'),
  start: (data: { deviceCode?: string; telemetryMs?: number }) =>
    request.post<never, DeviceSimulatorStatus>('/api/resources/device-simulator/start', data, {
      timeout: 130000,
    }),
  stop: () =>
    request.post<never, DeviceSimulatorStatus>('/api/resources/device-simulator/stop'),
}
