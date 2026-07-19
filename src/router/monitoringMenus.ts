import type { MenuItem } from '@/types/api'

const monitoringItems: MenuItem[] = [
  { id: -601, parentId: -600, menuName: '塔吊监测', menuType: 'MENU', routeName: 'TowerCraneMonitoring', routePath: '/monitoring/tower-cranes', componentPath: 'monitoring/tower-crane/index', icon: 'TowerControl', permissionCode: 'resource:device:list', sortOrder: 1, visible: true, status: 'ENABLED', cacheable: true, children: [] },
  { id: -602, parentId: -600, menuName: '升降机监测', menuType: 'MENU', routeName: 'ConstructionLiftMonitoring', routePath: '/monitoring/construction-lifts', componentPath: 'monitoring/construction-lift/index', icon: 'Building2', permissionCode: 'resource:device:list', sortOrder: 2, visible: true, status: 'ENABLED', cacheable: true, children: [] },
  { id: -603, parentId: -600, menuName: '高支模监测', menuType: 'MENU', routeName: 'HighFormworkMonitoring', routePath: '/monitoring/high-formwork', componentPath: 'monitoring/high-formwork/index', icon: 'Activity', permissionCode: 'resource:device:list', sortOrder: 3, visible: true, status: 'ENABLED', cacheable: true, children: [] },
  { id: -604, parentId: -600, menuName: '深基坑监测', menuType: 'MENU', routeName: 'DeepPitMonitoring', routePath: '/monitoring/deep-pits', componentPath: 'monitoring/deep-pit/index', icon: 'Construction', permissionCode: 'resource:device:list', sortOrder: 4, visible: true, status: 'ENABLED', cacheable: true, children: [] },
  { id: -605, parentId: -600, menuName: '设备告警中心', menuType: 'MENU', routeName: 'DeviceAlarmCenter', routePath: '/monitoring/alarms', componentPath: 'monitoring/alarms/index', icon: 'TriangleAlert', permissionCode: 'resource:device:list', sortOrder: 5, visible: true, status: 'ENABLED', cacheable: true, children: [] },
  { id: -606, parentId: -600, menuName: '监测配置', menuType: 'MENU', routeName: 'DeviceThresholdRules', routePath: '/monitoring/thresholds', componentPath: 'monitoring/thresholds/index', icon: 'Settings2', permissionCode: 'resource:device:list', sortOrder: 6, visible: true, status: 'ENABLED', cacheable: true, children: [] },
]

function cloneMenus(items: MenuItem[]): MenuItem[] {
  return items.map((item) => ({ ...item, children: cloneMenus(item.children || []) }))
}

function flatten(items: MenuItem[]): MenuItem[] {
  return items.flatMap((item) => [item, ...flatten(item.children || [])])
}

export function augmentMonitoringMenus(items: MenuItem[], canViewDevices: boolean): MenuItem[] {
  if (!canViewDevices) return items
  const result = cloneMenus(items)
  const all = flatten(result)
  const paths = new Set(all.map((item) => item.routePath).filter(Boolean))
  const missing = monitoringItems.filter((item) => !paths.has(item.routePath)).map((item) => ({ ...item, children: [] }))
  if (!missing.length) return result
  const directory = all.find((item) => item.routePath === '/monitoring' || item.menuName === '设备监测')
  if (directory) {
    directory.children = [...(directory.children || []), ...missing].sort((left, right) => left.sortOrder - right.sortOrder)
  } else {
    result.push({ id: -600, menuName: '设备监测', menuType: 'DIRECTORY', routePath: '/monitoring', icon: 'MonitorCog', sortOrder: 15, visible: true, status: 'ENABLED', cacheable: false, children: missing })
  }
  return result.sort((left, right) => left.sortOrder - right.sortOrder)
}
