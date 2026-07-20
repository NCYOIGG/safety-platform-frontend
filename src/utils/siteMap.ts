import type { Site } from '@/api/resource/site'

export interface SiteMapPoint {
  id: string
  label: string
  longitude: number
  latitude: number
  site: Site
  isPrimary: boolean
}

export const DEFAULT_SITE_COORDINATE = {
  longitude: 113.947,
  latitude: 22.518,
}

const DEMO_OFFSETS: Array<[number, number]> = [
  [0, 0],
  [0.018, 0.008],
  [-0.014, 0.012],
  [0.01, -0.014],
]

const DEMO_LABELS = ['项目中心', '东侧施工区', '北侧作业区', '南侧材料区']

export function isValidCoordinate(longitude?: number, latitude?: number) {
  return (
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180 &&
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90
  )
}

export function buildDemoSitePoints(site: Site): SiteMapPoint[] {
  const hasCoordinate = isValidCoordinate(site.longitude, site.latitude)
  const baseLongitude = hasCoordinate
    ? (site.longitude as number)
    : DEFAULT_SITE_COORDINATE.longitude
  const baseLatitude = hasCoordinate ? (site.latitude as number) : DEFAULT_SITE_COORDINATE.latitude

  return DEMO_OFFSETS.map(([longitudeOffset, latitudeOffset], index) => ({
    id: `${site.id}-demo-${index + 1}`,
    label: DEMO_LABELS[index] ?? `演示定位 ${index + 1}`,
    longitude: Number((baseLongitude + longitudeOffset).toFixed(6)),
    latitude: Number((baseLatitude + latitudeOffset).toFixed(6)),
    site,
    isPrimary: index === 0,
  }))
}
