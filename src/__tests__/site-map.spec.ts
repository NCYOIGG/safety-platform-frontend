import { describe, expect, it } from 'vitest'
import type { Site } from '@/api/resource/site'
import {
  buildDemoSitePoints,
  DEFAULT_SITE_COORDINATE,
  isValidCoordinate,
} from '@/utils/siteMap'

const site: Site = {
  id: 7,
  siteCode: 'SITE-TEST-007',
  siteName: '测试施工场地',
  address: '深圳市南山区',
  managerName: '项目负责人',
  managerPhone: '13800000000',
  longitude: 113.947,
  latitude: 22.518,
  startDate: '2026-01-01',
  plannedEndDate: '2027-01-01',
  status: 'ENABLED',
  description: '测试数据',
  createdAt: '2026-01-01T00:00:00',
}

describe('site map demo points', () => {
  it('creates four clickable positions backed by the same real site', () => {
    const points = buildDemoSitePoints(site)

    expect(points).toHaveLength(4)
    expect(points[0]).toMatchObject({
      label: '项目中心',
      longitude: site.longitude,
      latitude: site.latitude,
      isPrimary: true,
    })
    expect(points.every((point) => point.site === site)).toBe(true)
    expect(new Set(points.map((point) => `${point.longitude},${point.latitude}`)).size).toBe(4)
  })

  it('uses the project default coordinate when the site has no valid coordinate', () => {
    const points = buildDemoSitePoints({
      ...site,
      longitude: undefined,
      latitude: undefined,
    })

    expect(points[0]?.longitude).toBe(DEFAULT_SITE_COORDINATE.longitude)
    expect(points[0]?.latitude).toBe(DEFAULT_SITE_COORDINATE.latitude)
  })

  it('validates longitude and latitude ranges', () => {
    expect(isValidCoordinate(113.947, 22.518)).toBe(true)
    expect(isValidCoordinate(181, 22.518)).toBe(false)
    expect(isValidCoordinate(113.947, -91)).toBe(false)
    expect(isValidCoordinate(undefined, undefined)).toBe(false)
  })
})
