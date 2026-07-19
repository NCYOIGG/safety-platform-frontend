<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ status: string }>()
const statusMap: Record<string, [string, string]> = {
  ENABLED: ['success', '启用'],
  DISABLED: ['info', '停用'],
  ONLINE: ['success', '在线'],
  OFFLINE: ['info', '离线'],
  CHECKING: ['warning', '检测中'],
  UNKNOWN: ['info', '未检测'],
  WARNING: ['warning', '预警'],
  SERIOUS: ['danger', '严重'],
  CRITICAL: ['danger', '紧急'],
  PENDING_REVIEW: ['warning', '待复核'],
  CONFIRMED: ['danger', '已确认'],
  FALSE_POSITIVE: ['info', '误报'],
  OPEN: ['danger', '待处理'],
  ACKNOWLEDGED: ['warning', '已确认'],
  RECOVERED: ['success', '已恢复'],
  CLOSED: ['success', '已关闭'],
  RUNNING: ['warning', '分析中'],
  IDLE: ['success', '待命'],
  STOPPED: ['info', '已停止'],
  OFF: ['info', '已停止'],
  ERROR: ['danger', '运行异常'],
  SUCCEEDED: ['success', '成功'],
  FAILED: ['danger', '失败'],
  AUTO_ON: ['success', '自动喷淋'],
  MANUAL_ON: ['warning', '人工控制'],
  STOP_PENDING: ['warning', '延时停止'],
  NORMAL: ['success', '正常'],
  VALID: ['success', '有效'],
  PENDING: ['info', '待下发'],
  SENT: ['primary', '待回执'],
  SUCCEEDED: ['success', '已成功'],
  FAILED: ['danger', '失败'],
  TIMEOUT: ['warning', '已超时'],
}
const item = computed(() => statusMap[props.status] || ['info', props.status])
</script>

<template>
  <el-tag :type="item[0] as never" effect="light" round>{{ item[1] }}</el-tag>
</template>
