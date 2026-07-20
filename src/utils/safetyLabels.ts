import type { RiskType } from '@/api/safety/evidence'

export const riskTypeLabels: Record<RiskType, string> = {
  NO_HELMET: '未佩戴安全帽',
  NO_SAFETY_VEST: '未穿反光衣',
  NO_MASK: '未佩戴口罩',
  SMOKING: '现场吸烟',
  OPEN_FLAME: '现场明火',
}

export const alarmEventLabels: Record<string, string> = {
  OPENED: '生成报警',
  EVIDENCE_MERGED: '合并证据',
  ACKNOWLEDGED: '确认报警',
  CLOSED: '关闭报警',
}

export function formatDateTime(value?: string) {
  return value ? value.replace('T', ' ').slice(0, 19) : '—'
}

export function formatConfidence(value?: number) {
  return value === undefined ? '—' : `${(value * 100).toFixed(1)}%`
}
