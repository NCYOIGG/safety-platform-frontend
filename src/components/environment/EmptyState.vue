<script setup lang="ts">
import { CircleAlert, Inbox } from 'lucide-vue-next'
defineProps<{ title?: string; description?: string; error?: boolean }>()
</script>

<template>
  <div class="empty-state" :class="{ error }">
    <CircleAlert v-if="error" :size="30" />
    <Inbox v-else :size="30" />
    <strong>{{ title || (error ? '数据加载失败' : '暂无环境数据') }}</strong>
    <span>{{ description || (error ? '请检查后端服务、网络连接或访问权限后重试。' : '当前查询条件下尚未采集到施工现场环境数据。') }}</span>
    <slot />
  </div>
</template>

<style scoped>
.empty-state{min-height:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:var(--color-text-muted);text-align:center;padding:20px}.empty-state.error{color:var(--color-danger)}strong{font-size:14px;color:var(--color-text-primary)}.error strong{color:var(--color-danger)}span{font-size:13px;color:var(--color-text-secondary);max-width:360px}
</style>
