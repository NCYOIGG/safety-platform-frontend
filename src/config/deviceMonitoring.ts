import type { Component } from 'vue'
import { Activity, Building2, Construction, TowerControl } from 'lucide-vue-next'
import type { DeviceMonitorType, ThresholdRule } from '@/types/deviceMonitoring'

export interface MetricPresentation {
  code: string
  name: string
  unit: string
}

export interface CommandPreset {
  type: string
  label: string
  description: string
  parameters: Record<string, unknown>
  dangerous?: boolean
}

export interface DeviceMonitorConfig {
  typeCode: DeviceMonitorType
  title: string
  shortName: string
  description: string
  icon: Component
  accent: string
  metrics: MetricPresentation[]
  commands: CommandPreset[]
}

export const DEVICE_MONITOR_CONFIGS: Record<DeviceMonitorType, DeviceMonitorConfig> = {
  TOWER_CRANE: {
    typeCode: 'TOWER_CRANE',
    title: '塔吊实时监测',
    shortName: '塔吊',
    description: '实时掌握载重、力矩、吊钩高度、工作幅度和现场风速。',
    icon: TowerControl,
    accent: '#1677ff',
    metrics: [
      { code: 'LOAD_TON', name: '当前载重', unit: 't' },
      { code: 'MOMENT_TON_M', name: '载重力矩', unit: 't.m' },
      { code: 'HEIGHT_M', name: '吊钩高度', unit: 'm' },
      { code: 'RADIUS_M', name: '工作幅度', unit: 'm' },
      { code: 'ROTATION_DEG', name: '回转角度', unit: 'deg' },
      { code: 'WIND_SPEED_MPS', name: '现场风速', unit: 'm/s' },
      { code: 'TILT_DEG', name: '塔身倾角', unit: 'deg' },
    ],
    commands: [
      { type: 'RESET_ALARM', label: '复位报警', description: '清除设备侧已解除的报警状态。', parameters: {} },
      { type: 'SET_LIMIT', label: '设置载重限值', description: '向塔吊控制器同步载重限值。', parameters: { loadLimitTon: 8 } },
      { type: 'EMERGENCY_STOP', label: '紧急停止', description: '立即停止塔吊运行，仅用于危险状态。', parameters: {}, dangerous: true },
    ],
  },
  CONSTRUCTION_LIFT: {
    typeCode: 'CONSTRUCTION_LIFT',
    title: '升降机实时监测',
    shortName: '升降机',
    description: '跟踪运行速度、轿厢载荷、楼层、门状态和急停信号。',
    icon: Building2,
    accent: '#13c2c2',
    metrics: [
      { code: 'SPEED_MPS', name: '运行速度', unit: 'm/s' },
      { code: 'LOAD_KG', name: '当前载荷', unit: 'kg' },
      { code: 'FLOOR', name: '当前楼层', unit: '层' },
      { code: 'DOOR_STATUS', name: '轿门状态', unit: '' },
      { code: 'OVERLOAD', name: '超载信号', unit: '' },
      { code: 'EMERGENCY_STOP', name: '急停信号', unit: '' },
    ],
    commands: [
      { type: 'RESET_ALARM', label: '复位报警', description: '清除设备侧已解除的报警状态。', parameters: {} },
      { type: 'SET_FLOOR', label: '设置目标楼层', description: '下发升降机目标楼层。', parameters: { floor: 1 } },
      { type: 'STOP', label: '停止运行', description: '立即停止升降机运行。', parameters: {}, dangerous: true },
    ],
  },
  HIGH_FORMWORK: {
    typeCode: 'HIGH_FORMWORK',
    title: '高支模实时监测',
    shortName: '高支模',
    description: '集中查看应力、位移、沉降、倾角和支撑压力变化。',
    icon: Activity,
    accent: '#22c55e',
    metrics: [
      { code: 'STRESS_KPA', name: '杆件应力', unit: 'kPa' },
      { code: 'DISPLACEMENT_MM', name: '水平位移', unit: 'mm' },
      { code: 'SETTLEMENT_MM', name: '竖向沉降', unit: 'mm' },
      { code: 'TILT_DEG', name: '支架倾角', unit: 'deg' },
      { code: 'VIBRATION_MMS', name: '结构振动', unit: 'mm/s' },
      { code: 'SUPPORT_PRESSURE_KPA', name: '支撑压力', unit: 'kPa' },
    ],
    commands: [
      { type: 'RESET_ALARM', label: '复位报警', description: '清除采集终端已解除的报警。', parameters: {} },
      { type: 'CALIBRATE', label: '传感器校准', description: '启动现场传感器零点校准。', parameters: { scope: 'ALL' } },
      { type: 'SET_SAMPLING_INTERVAL', label: '设置采样周期', description: '调整遥测采样间隔。', parameters: { intervalSeconds: 5 } },
    ],
  },
  DEEP_PIT: {
    typeCode: 'DEEP_PIT',
    title: '深基坑实时监测',
    shortName: '深基坑',
    description: '监测水位、孔隙水压力、水平位移、沉降和支撑轴力。',
    icon: Construction,
    accent: '#f59e0b',
    metrics: [
      { code: 'WATER_LEVEL_M', name: '地下水位', unit: 'm' },
      { code: 'PORE_PRESSURE_KPA', name: '孔隙水压力', unit: 'kPa' },
      { code: 'HORIZONTAL_DISPLACEMENT_MM', name: '水平位移', unit: 'mm' },
      { code: 'VERTICAL_DISPLACEMENT_MM', name: '竖向位移', unit: 'mm' },
      { code: 'SUPPORT_AXIAL_KN', name: '支撑轴力', unit: 'kN' },
      { code: 'RAINFALL_MM_H', name: '小时降雨量', unit: 'mm/h' },
    ],
    commands: [
      { type: 'RESET_ALARM', label: '复位报警', description: '清除采集终端已解除的报警。', parameters: {} },
      { type: 'CALIBRATE', label: '传感器校准', description: '启动现场传感器零点校准。', parameters: { scope: 'ALL' } },
      { type: 'SET_SAMPLING_INTERVAL', label: '设置采样周期', description: '调整遥测采样间隔。', parameters: { intervalSeconds: 5 } },
    ],
  },
}

export function metricPresentation(type: DeviceMonitorType, code: string) {
  return DEVICE_MONITOR_CONFIGS[type].metrics.find((metric) => metric.code === code)
}

function breached(value: number, min?: number, max?: number) {
  return (min != null && value < min) || (max != null && value > max)
}

export function metricLevel(value: unknown, rule?: ThresholdRule) {
  if (typeof value !== 'number' || !rule?.enabled) return 'NORMAL'
  if (breached(value, rule.criticalMin, rule.criticalMax)) return 'CRITICAL'
  if (breached(value, rule.seriousMin, rule.seriousMax)) return 'SERIOUS'
  if (breached(value, rule.warningMin, rule.warningMax)) return 'WARNING'
  return 'NORMAL'
}

export function displayMetricValue(value: unknown, scale = 2) {
  if (value == null) return '--'
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'number') return value.toFixed(Math.max(0, Math.min(scale, 3)))
  return String(value)
}
