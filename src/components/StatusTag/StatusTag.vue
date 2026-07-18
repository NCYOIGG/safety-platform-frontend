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
}
const item = computed(() => statusMap[props.status] || ['info', props.status])
</script>

<template>
  <el-tag :type="item[0] as never" effect="light" round>{{ item[1] }}</el-tag>
</template>
