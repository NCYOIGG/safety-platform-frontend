import type { RouteRecordRaw } from 'vue-router'
import router from './index'
import type { MenuItem } from '@/types/api'

const components: Record<string, () => Promise<unknown>> = {
  'system/users/index': () => import('@/views/system/UserManagementView.vue'),
  'system/roles/index': () => import('@/views/system/RoleManagementView.vue'),
  'system/menus/index': () => import('@/views/system/MenuManagementView.vue'),
  'fine/index': () => import('@/views/fine/FineManagementView.vue'),
  'resource/sites/index': () => import('@/views/resource/SiteManagementView.vue'),
  'resource/device-types/index': () => import('@/views/resource/DeviceTypeManagementView.vue'),
  'resource/devices/index': () => import('@/views/resource/DeviceManagementView.vue'),
  'digital-twin/index': () => import('@/views/digital-twin/SiteSceneView.vue'),
  'video/cameras/index': () => import('@/views/video/cameras/index.vue'),
  'video/monitor/index': () => import('@/views/video/monitor/index.vue'),
  'ai/config/index': () => import('@/views/ai/config/index.vue'),
  'risk/evidence/index': () => import('@/views/risk/evidence/index.vue'),
  'alarms/index': () => import('@/views/alarms/index.vue'),
  'environment/monitoring/index': () => import('@/views/environment/EnvironmentMonitoringView.vue'),
  'environment/alerts/index': () => import('@/views/environment/EnvironmentAlertView.vue'),
  'environment/sprinklers/index': () => import('@/views/environment/EnvironmentSprinklerView.vue'),
  'environment/statistics/index': () => import('@/views/environment/EnvironmentStatisticsView.vue'),
  'monitoring/tower-crane/index': () => import('@/views/monitoring/TowerCraneView.vue'),
  'monitoring/construction-lift/index': () => import('@/views/monitoring/ConstructionLiftView.vue'),
  'monitoring/high-formwork/index': () => import('@/views/monitoring/HighFormworkView.vue'),
  'monitoring/deep-pit/index': () => import('@/views/monitoring/DeepPitView.vue'),
  'monitoring/alarms/index': () => import('@/views/monitoring/AlarmCenterView.vue'),
  'monitoring/thresholds/index': () => import('@/views/monitoring/ThresholdRuleView.vue'),
}

const installed: string[] = []

function visit(items: MenuItem[]) {
  for (const menu of items) {
    if (
      menu.menuType === 'MENU' &&
      menu.componentPath &&
      menu.routeName &&
      !['Dashboard', 'Profile'].includes(menu.routeName)
    ) {
      const component = components[menu.componentPath]
      if (component && !router.hasRoute(menu.routeName)) {
        const route: RouteRecordRaw = {
          path: (menu.routePath || '').replace(/^\//, ''),
          name: menu.routeName,
          component,
          meta: { title: menu.menuName, permission: menu.permissionCode },
        }
        router.addRoute('Root', route)
        installed.push(menu.routeName)
      }
    }
    visit(menu.children || [])
  }
}

export function installDynamicRoutes(menus: MenuItem[]) {
  if (!installed.length) visit(menus)
}

export function removeDynamicRoutes() {
  for (const name of installed.splice(0)) router.removeRoute(name)
}
