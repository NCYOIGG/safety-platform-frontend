import type { MetricDefinition } from '@/types/deviceMonitoring'

const MODEL_RADIUS_RANGE = { min: 4, max: 24 }
const MODEL_HOOK_HEIGHT_RANGE = { min: 3, max: 30 }

interface NumericRange {
  min: number
  max: number
}

export interface TowerCraneMotionState {
  boomAngle: number
  trolleyPosition: number
  hookHeight: number
  complete: boolean
  missingMetrics: string[]
}

function finiteNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function metricRange(
  definitions: MetricDefinition[],
  code: string,
  fallback: NumericRange,
): NumericRange {
  const definition = definitions.find((item) => item.code === code)
  const min = finiteNumber(definition?.minValue) ?? fallback.min
  const max = finiteNumber(definition?.maxValue) ?? fallback.max
  return max > min ? { min, max } : fallback
}

function mapRange(value: number, source: NumericRange, target: NumericRange) {
  const bounded = Math.min(source.max, Math.max(source.min, value))
  const ratio = (bounded - source.min) / (source.max - source.min)
  return target.min + ratio * (target.max - target.min)
}

function normalizeAngle(value: number) {
  return ((value % 360) + 360) % 360
}

export function towerCraneMotionFromTelemetry(
  payload: Record<string, unknown> | undefined,
  definitions: MetricDefinition[],
): TowerCraneMotionState {
  const rotation = finiteNumber(payload?.ROTATION_DEG)
  const radius = finiteNumber(payload?.RADIUS_M)
  const height = finiteNumber(payload?.HEIGHT_M)
  const missingMetrics = [
    rotation == null ? 'ROTATION_DEG' : '',
    radius == null ? 'RADIUS_M' : '',
    height == null ? 'HEIGHT_M' : '',
  ].filter(Boolean)

  return {
    boomAngle: rotation == null ? 0 : normalizeAngle(rotation),
    trolleyPosition:
      radius == null
        ? 12
        : mapRange(
            radius,
            metricRange(definitions, 'RADIUS_M', { min: 0, max: 80 }),
            MODEL_RADIUS_RANGE,
          ),
    hookHeight:
      height == null
        ? 12
        : mapRange(
            height,
            metricRange(definitions, 'HEIGHT_M', { min: -10, max: 300 }),
            MODEL_HOOK_HEIGHT_RANGE,
          ),
    complete: missingMetrics.length === 0,
    missingMetrics,
  }
}
