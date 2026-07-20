import request from './request'
import type {
  TowerCranePredictionPage,
  TowerCranePredictionReceipt,
  TowerCranePredictionTrend,
} from '@/types/towerCranePrediction'

export const towerCranePredictionApi = {
  predictFromTelemetry: (deviceCode: string, requestId?: string) =>
    request.post<never, TowerCranePredictionReceipt>(
      `/api/cranes/${encodeURIComponent(deviceCode)}/predictions/from-telemetry`,
      requestId ? { requestId } : {},
    ),
  history: (deviceCode: string, params: Record<string, unknown>) =>
    request.get<never, TowerCranePredictionPage>(
      `/api/cranes/${encodeURIComponent(deviceCode)}/predictions/history`,
      { params },
    ),
  trends: (deviceCode: string, params: Record<string, unknown>) =>
    request.get<never, TowerCranePredictionTrend>(
      `/api/cranes/${encodeURIComponent(deviceCode)}/predictions/trends`,
      { params },
    ),
}
