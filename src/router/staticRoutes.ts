import type { RouteRecordRaw } from 'vue-router'
import MainLayout from '@/layouts/MainLayout.vue'

export const staticRoutes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/auth/LoginView.vue'),
    meta: { public: true, title: '登录' },
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/views/auth/RegisterView.vue'),
    meta: { public: true, title: '注册' },
  },
  {
    path: '/fines/payment-result',
    name: 'FinePaymentResult',
    component: () => import('@/views/fine/PaymentResultView.vue'),
    meta: { title: 'Payment Result' },
  },
  {
    path: '/',
    name: 'Root',
    component: MainLayout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/DashboardView.vue'),
        meta: { title: '综合首页' },
      },
      {
        path: 'digital-twin',
        name: 'DigitalTwinScene',
        component: () => import('@/views/digital-twin/SiteSceneView.vue'),
        meta: { title: '三维现场', permission: 'twin:scene:view' },
      },
      {
        path: 'tower-crane/visualization',
        name: 'TowerCraneVisualization',
        component: () => import('@/views/tower-crane/TowerCraneVisualizationView.vue'),
        meta: { title: '塔吊安全预测与3D可视化' },
      },
      {
        path: 'profile',
        name: 'Profile',
        component: () => import('@/views/profile/ProfileView.vue'),
        meta: { title: '个人中心' },
      },
      {
        path: 'monitoring/tower-cranes',
        name: 'TowerCraneMonitoring',
        component: () => import('@/views/monitoring/TowerCraneView.vue'),
        meta: { title: '塔吊监测', permission: 'resource:device:list' },
      },
      {
        path: 'monitoring/construction-lifts',
        name: 'ConstructionLiftMonitoring',
        component: () => import('@/views/monitoring/ConstructionLiftView.vue'),
        meta: { title: '升降机监测', permission: 'resource:device:list' },
      },
      {
        path: 'monitoring/high-formwork',
        name: 'HighFormworkMonitoring',
        component: () => import('@/views/monitoring/HighFormworkView.vue'),
        meta: { title: '高支模监测', permission: 'resource:device:list' },
      },
      {
        path: 'monitoring/deep-pits',
        name: 'DeepPitMonitoring',
        component: () => import('@/views/monitoring/DeepPitView.vue'),
        meta: { title: '深基坑监测', permission: 'resource:device:list' },
      },
      {
        path: 'monitoring/alarms',
        name: 'DeviceAlarmCenter',
        component: () => import('@/views/monitoring/AlarmCenterView.vue'),
        meta: { title: '设备告警中心', permission: 'resource:device:list' },
      },
      {
        path: 'monitoring/thresholds',
        name: 'DeviceThresholdRules',
        component: () => import('@/views/monitoring/ThresholdRuleView.vue'),
        meta: { title: '监测配置', permission: 'resource:device:list' },
      },
    ],
  },
  {
    path: '/403',
    name: 'Forbidden',
    component: () => import('@/views/error/ForbiddenView.vue'),
    meta: { public: true, title: '没有权限' },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('@/views/error/NotFoundView.vue'),
    meta: { public: true, title: '页面不存在' },
  },
]
