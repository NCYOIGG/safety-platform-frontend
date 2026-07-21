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

export function formatEventDuration(start?: string, end?: string) {
  const durationSeconds = Math.max(
    0,
    Math.round((new Date(end || '').getTime() - new Date(start || '').getTime()) / 1000),
  )
  if (!Number.isFinite(durationSeconds) || durationSeconds === 0) return '瞬时'
  if (durationSeconds < 60) return `${durationSeconds} 秒`
  const minutes = Math.floor(durationSeconds / 60)
  const seconds = durationSeconds % 60
  if (minutes < 60) return seconds ? `${minutes} 分 ${seconds} 秒` : `${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  return remainingMinutes ? `${hours} 小时 ${remainingMinutes} 分` : `${hours} 小时`
}
