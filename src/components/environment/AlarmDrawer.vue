<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { environmentApi } from '@/api/environment'
import EmptyState from './EmptyState.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import type { EnvironmentAlarm, EnvironmentNotification } from '@/types/environment'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ alarm: EnvironmentAlarm | null }>()
const emit = defineEmits<{ changed: [] }>()
const notifications = ref<EnvironmentNotification[]>([])
const notificationLoading = ref(false)
const notificationError = ref(false)
const actionLoading = ref(false)
const levelText = computed(() => ({ WARNING: '预警', SERIOUS: '严重', CRITICAL: '紧急' })[props.alarm?.level || 'WARNING'])
const notificationStatusText: Record<string, string> = { SENT: '发送成功', FAILED: '发送失败', GAVE_UP: '重试终止' }
const notificationStatusType: Record<string, 'success' | 'warning' | 'danger'> = { SENT: 'success', FAILED: 'warning', GAVE_UP: 'danger' }
const notificationChannelText: Record<string, string> = { EMAIL: '邮件' }

function formatNotificationStatus(status?: string) { return notificationStatusText[status || ''] || status || '未知' }
function notificationTagType(status?: string) { return notificationStatusType[status || ''] || 'warning' }
function formatNotificationChannel(channel?: string) { return notificationChannelText[channel || ''] || channel || '—' }
function isNotificationFailed(record: EnvironmentNotification) { return record.status === 'FAILED' || record.status === 'GAVE_UP' }

async function loadNotifications() {
  if (!props.alarm) return
  notificationLoading.value = true
  notificationError.value = false
  try { notifications.value = await environmentApi.notifications(props.alarm.id) } catch { notifications.value = []; notificationError.value = true } finally { notificationLoading.value = false }
}
async function acknowledge() {
  if (!props.alarm) return
  actionLoading.value = true
  try { await environmentApi.acknowledgeAlarm(props.alarm.id); ElMessage.success('环境报警已确认。'); emit('changed') } finally { actionLoading.value = false }
}
async function closeAlarm() {
  if (!props.alarm) return
  actionLoading.value = true
  try { await environmentApi.closeAlarm(props.alarm.id); ElMessage.success('已关闭恢复后的环境报警。'); emit('changed') } finally { actionLoading.value = false }
}
async function retry(id: number) {
  await environmentApi.retryNotification(id)
  ElMessage.success('已提交通知重试请求。')
  await loadNotifications()
}

watch(() => props.alarm?.id, loadNotifications)
</script>

<template>
  <el-drawer v-model="open" size="560px" :with-header="false">
    <template v-if="alarm">
      <div class="drawer-head"><div><p>施工现场环境报警</p><h2>{{ alarm.metricCode }} {{ levelText }}</h2></div><StatusTag :status="alarm.status" /></div>
      <el-descriptions :column="2" border>
        <el-descriptions-item label="峰值">{{ alarm.peakValue }}</el-descriptions-item><el-descriptions-item label="合并次数">{{ alarm.mergeCount }}</el-descriptions-item>
        <el-descriptions-item label="首次触发">{{ alarm.firstTriggeredAt }}</el-descriptions-item><el-descriptions-item label="最近触发">{{ alarm.lastTriggeredAt }}</el-descriptions-item>
      </el-descriptions>
      <div class="drawer-actions"><el-button v-if="alarm.status === 'OPEN'" :loading="actionLoading" type="primary" @click="acknowledge">确认报警</el-button><el-popconfirm v-if="alarm.status === 'RECOVERED'" title="确认关闭此已恢复报警？" @confirm="closeAlarm"><template #reference><el-button :loading="actionLoading" type="danger">关闭报警</el-button></template></el-popconfirm></div>
      <el-tabs>
        <el-tab-pane label="报警事件">
          <el-timeline v-if="alarm.events.length"><el-timeline-item v-for="event in alarm.events" :key="event.id" :timestamp="event.occurredAt" :type="event.level === 'CRITICAL' ? 'danger' : event.level === 'SERIOUS' ? 'warning' : 'primary'"><strong>{{ event.message }}</strong><p>{{ event.metricValue }}</p></el-timeline-item></el-timeline>
          <EmptyState v-else title="暂无报警事件" />
        </el-tab-pane>
        <el-tab-pane label="通知记录">
          <el-skeleton v-if="notificationLoading" :rows="4" animated />
          <el-table v-else-if="notifications.length" :data="notifications">
            <el-table-column label="渠道"><template #default="scope">{{ formatNotificationChannel(scope.row.channel) }}</template></el-table-column>
            <el-table-column prop="recipient" label="接收人" min-width="160" show-overflow-tooltip />
            <el-table-column label="状态" width="108"><template #default="scope"><el-tag :type="notificationTagType(scope.row.status)" effect="light">{{ formatNotificationStatus(scope.row.status) }}</el-tag></template></el-table-column>
            <el-table-column label="失败原因" min-width="150"><template #default="scope"><el-tooltip v-if="isNotificationFailed(scope.row) && scope.row.failureReason" :content="scope.row.failureReason" placement="top"><span class="failure-reason">{{ scope.row.failureReason }}</span></el-tooltip><span v-else class="muted">—</span></template></el-table-column>
            <el-table-column label="操作" width="76"><template #default="scope"><el-button link type="primary" @click="retry(scope.row.id)">重试</el-button></template></el-table-column>
          </el-table>
          <EmptyState v-else :error="notificationError" :title="notificationError ? '通知记录加载失败' : '暂无通知记录'" />
        </el-tab-pane>
      </el-tabs>
    </template>
  </el-drawer>
</template>

<style scoped>
.drawer-head{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px}.drawer-head p{margin:0;color:var(--color-text-secondary);font-size:13px}.drawer-head h2{margin:5px 0 0;font-size:22px}.drawer-actions{margin:16px 0}.el-timeline{padding:14px 4px}.el-timeline p{margin:5px 0;color:var(--color-text-secondary);font-size:13px}.failure-reason{display:inline-block;max-width:140px;overflow:hidden;text-overflow:ellipsis;vertical-align:middle;white-space:nowrap;color:var(--color-danger)}
</style>
