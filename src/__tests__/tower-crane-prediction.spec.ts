import { describe, expect, it } from 'vitest'
import {
  factorDirection,
  featureName,
  probabilityPercent,
  riskPresentation,
} from '@/utils/towerCranePrediction'

describe('tower crane prediction presentation', () => {
  it('maps model risk levels to stable Chinese labels', () => {
    expect(riskPresentation('SAFE')).toMatchObject({ label: '安全', color: '#16a34a' })
    expect(riskPresentation('WARNING')).toMatchObject({ label: '预警', color: '#d97706' })
    expect(riskPresentation('DANGER')).toMatchObject({ label: '危险', color: '#dc2626' })
    expect(riskPresentation()).toMatchObject({ label: '暂无结果' })
  })

  it('converts probabilities to bounded percentages', () => {
    expect(probabilityPercent(0.311311)).toBeCloseTo(31.1311)
    expect(probabilityPercent(-0.2)).toBe(0)
    expect(probabilityPercent(1.4)).toBe(100)
    expect(probabilityPercent(Number.NaN)).toBe(0)
  })

  it('presents known model features and deviation directions', () => {
    expect(featureName('moment_ratio')).toBe('力矩比')
    expect(featureName('custom_feature')).toBe('custom_feature')
    expect(factorDirection('HIGH')).toBe('偏高')
    expect(factorDirection('BELOW')).toBe('偏低')
  })
})
