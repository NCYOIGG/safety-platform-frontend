import type { TowerCraneRiskLevel } from '@/types/towerCranePrediction'

const RISK_PRESENTATION: Record<TowerCraneRiskLevel, { label: string; color: string }> = {
  SAFE: { label: '安全', color: '#16a34a' },
  WARNING: { label: '预警', color: '#d97706' },
  DANGER: { label: '危险', color: '#dc2626' },
}
const FEATURE_NAMES: Record<string, string> = {
  load: '载重',
  trolley_radius: '工作幅度',
  wind_speed: '风速',
  moment_ratio: '力矩比',
  hook_height: '吊钩高度',
  slewing_angle: '回转角度',
  load_radius_product: '载重幅度积',
}

export function riskPresentation(level?: string) {
  return RISK_PRESENTATION[level as TowerCraneRiskLevel] || { label: level || '暂无结果', color: '#64748b' }
}

export function probabilityPercent(value?: number) {
  if (!Number.isFinite(value)) return 0
  return Math.min(100, Math.max(0, Number(value) * 100))
}

export function featureName(feature: string) {
  return FEATURE_NAMES[feature] || feature
}

export function factorDirection(direction: string) {
  return direction === 'HIGH' || direction === 'ABOVE' ? '偏高' : direction === 'LOW' || direction === 'BELOW' ? '偏低' : direction
}
