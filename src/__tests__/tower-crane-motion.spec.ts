import { describe, expect, it } from 'vitest'
import type { MetricDefinition } from '@/types/deviceMonitoring'
import { towerCraneMotionFromTelemetry } from '@/utils/towerCraneMotion'

function definition(code: string, minValue: number, maxValue: number): MetricDefinition {
  return {
    code,
    displayName: code,
    valueType: 'DECIMAL',
    unit: '',
    minValue,
    maxValue,
    scale: 2,
    required: true,
    allowedValues: [],
  }
}

const definitions = [
  definition('RADIUS_M', 0, 80),
  definition('HEIGHT_M', -10, 300),
]

describe('tower crane telemetry motion mapping', () => {
  it('maps physical telemetry into the bounded GLB travel', () => {
    const motion = towerCraneMotionFromTelemetry(
      { ROTATION_DEG: 450, RADIUS_M: 40, HEIGHT_M: 145 },
      definitions,
    )

    expect(motion).toMatchObject({
      boomAngle: 90,
      trolleyPosition: 14,
      hookHeight: 16.5,
      complete: true,
      missingMetrics: [],
    })
  })

  it('clamps out-of-range physical values before applying model travel', () => {
    expect(
      towerCraneMotionFromTelemetry(
        { ROTATION_DEG: -30, RADIUS_M: 100, HEIGHT_M: -20 },
        definitions,
      ),
    ).toMatchObject({ boomAngle: 330, trolleyPosition: 24, hookHeight: 3 })
  })

  it('reports missing animation metrics and uses a neutral model pose', () => {
    const motion = towerCraneMotionFromTelemetry({ LOAD_TON: 3.2 }, definitions)

    expect(motion).toMatchObject({
      boomAngle: 0,
      trolleyPosition: 12,
      hookHeight: 12,
      complete: false,
      missingMetrics: ['ROTATION_DEG', 'RADIUS_M', 'HEIGHT_M'],
    })
  })
})
