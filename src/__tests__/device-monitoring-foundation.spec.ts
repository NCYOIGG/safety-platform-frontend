import { describe, expect, it } from 'vitest'
import { DEVICE_MONITOR_CONFIGS, metricLevel } from '@/config/deviceMonitoring'
import { augmentMonitoringMenus } from '@/router/monitoringMenus'
import type { ThresholdRule } from '@/types/deviceMonitoring'

describe('device monitoring foundation', () => {
  it('defines distinct metrics and commands for all four supported device types', () => {
    const configs = Object.values(DEVICE_MONITOR_CONFIGS)
    expect(configs).toHaveLength(4)
    configs.forEach((config) => {
      expect(config.metrics.length).toBeGreaterThanOrEqual(6)
      expect(new Set(config.metrics.map((metric) => metric.code)).size).toBe(config.metrics.length)
      expect(config.commands.length).toBeGreaterThanOrEqual(3)
    })
  })

  it('uses the highest breached threshold as the metric level', () => {
    const rule: ThresholdRule = {
      id: 1, siteId: 1, deviceTypeCode: 'TOWER_CRANE', metricCode: 'LOAD_TON',
      warningMax: 8, seriousMax: 9, criticalMax: 10,
      continuousCount: 3, recoveryCount: 3, enabled: true,
    }
    expect(metricLevel(7.9, rule)).toBe('NORMAL')
    expect(metricLevel(8.1, rule)).toBe('WARNING')
    expect(metricLevel(9.1, rule)).toBe('SERIOUS')
    expect(metricLevel(10.1, rule)).toBe('CRITICAL')
  })

  it('adds the monitoring menu only for users with device view permission', () => {
    expect(augmentMonitoringMenus([], false)).toEqual([])
    const menus = augmentMonitoringMenus([], true)
    expect(menus[0]?.menuName).toBe('设备监测')
    expect(menus[0]?.children).toHaveLength(6)
    expect(new Set(menus[0]?.children.map((item) => item.routePath)).size).toBe(6)
  })
})
