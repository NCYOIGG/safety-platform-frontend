<script setup lang="ts">
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { CheckCircle2, Clock3, ShieldAlert } from 'lucide-vue-next'
import { deviceMonitoringApi } from '@/api/deviceMonitoring'
import EmptyState from '@/components/environment/EmptyState.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import type { DeviceAlarm } from '@/types/deviceMonitoring'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ alarmId?: number }>()
const emit = defineEmits<{ changed: [] }>()
const alarm = ref<DeviceAlarm | null>(null)
const loading = ref(false)
const actionLoading = ref(false)

function eventType(type: string) {
  return ({ TRIGGER: '触发报警', MERGE: '连续触发', ESCALATE: '风险升级', RECOVER: '指标恢复', ACKNOWLEDGE: '人工确认', CLOSE: '闭环关闭' })[type] || type
}

async function load() {
  if (!props.alarmId || !open.value) return
  loading.value = true
  try { alarm.value = await deviceMonitoringApi.alarm(props.alarmId) } finally { loading.value = false }
}

async function acknowledge() {
  if (!alarm.value) return
  actionLoading.value = true
  try {
    alarm.value = await deviceMonitoringApi.acknowledgeAlarm(alarm.value.id)
    ElMessage.success('报警已确认并记录处置人员。')
    emit('changed')
  } finally { actionLoading.value = false }
}

async function closeAlarm() {
  if (!alarm.value) return
  actionLoading.value = true
  try {
    alarm.value = await deviceMonitoringApi.closeAlarm(alarm.value.id)
    ElMessage.success('报警已完成闭环。')
    emit('changed')
  } finally { actionLoading.value = false }
}

watch([() => props.alarmId, open], load)
</script>

<template>
  <el-drawer v-model="open" size="600px" :with-header="false" class="alarm-detail-drawer">
    <el-skeleton v-if="loading" :rows="8" animated />
    <template v-else-if="alarm">
      <div class="drawer-head">
        <div class="alarm-icon"><ShieldAlert :size="23" /></div>
        <div class="drawer-title">
          <span>设备告警 #{{ alarm.id }}</span>
          <h2>{{ alarm.deviceCode }} · {{ alarm.metricCode }}</h2>
        </div>
        <StatusTag :status="alarm.level" />
      </div>

      <section class="alarm-kpis">
        <div><span>峰值</span><strong>{{ alarm.peakValue ?? '--' }}</strong></div>
        <div><span>连续触发</span><strong>{{ alarm.mergeCount + 1 }} 次</strong></div>
        <div><span>处理状态</span><StatusTag :status="alarm.status" /></div>
      </section>

      <el-descriptions :column="2" border>
        <el-descriptions-item label="首次触发">{{ alarm.firstTriggeredAt?.replace('T', ' ') }}</el-descriptions-item>
        <el-descriptions-item label="最近触发">{{ alarm.lastTriggeredAt?.replace('T', ' ') }}</el-descriptions-item>
        <el-descriptions-item label="数据来源">{{ alarm.source }}</el-descriptions-item>
        <el-descriptions-item label="确认时间">{{ alarm.acknowledgedAt?.replace('T', ' ') || '--' }}</el-descriptions-item>
      </el-descriptions>

      <div class="drawer-actions">
        <el-button v-if="alarm.status !== 'CLOSED' && !alarm.acknowledgedAt" v-permission="'resource:device:update'" type="primary" :loading="actionLoading" @click="acknowledge"><CheckCircle2 :size="16" />确认报警</el-button>
        <el-popconfirm v-if="alarm.status === 'RECOVERED'" title="确认该报警已处置完成并关闭？" @confirm="closeAlarm">
          <template #reference><el-button v-permission="'resource:device:update'" :loading="actionLoading" type="danger">确认关闭</el-button></template>
        </el-popconfirm>
      </div>

      <div class="section-title"><Clock3 :size="17" /><strong>处置时间线</strong></div>
      <el-timeline v-if="alarm.events?.length">
        <el-timeline-item v-for="event in alarm.events" :key="event.id" :timestamp="event.occurredAt?.replace('T', ' ')" :type="event.level === 'CRITICAL' ? 'danger' : event.level === 'SERIOUS' ? 'warning' : event.eventType === 'RECOVER' ? 'success' : 'primary'">
          <b>{{ eventType(event.eventType) }}</b>
          <p>{{ event.message }}<span v-if="event.metricValue != null"> · 指标值 {{ event.metricValue }}</span></p>
        </el-timeline-item>
      </el-timeline>
      <EmptyState v-else title="暂无报警事件记录" />
    </template>
  </el-drawer>
</template>

<style scoped>
.drawer-head { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.alarm-icon { width: 44px; height: 44px; display: grid; place-items: center; color: var(--color-danger); background: #fef2f2; border-radius: 8px; }
.drawer-title { flex: 1; min-width: 0; }.drawer-title span { color: var(--color-text-secondary); font-size: 12px; }.drawer-title h2 { margin: 4px 0 0; font-size: 20px; }
.alarm-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 18px; }
.alarm-kpis > div { min-height: 76px; padding: 13px; border: 1px solid var(--color-border); border-radius: 8px; }
.alarm-kpis span { display: block; color: var(--color-text-secondary); font-size: 12px; }.alarm-kpis strong { display: block; margin-top: 8px; font-size: 18px; }
.drawer-actions { display: flex; gap: 8px; margin: 18px 0 22px; }
.section-title { display: flex; align-items: center; gap: 7px; margin: 22px 0 16px; }
.el-timeline { padding: 4px 4px 4px 8px; }.el-timeline p { margin: 5px 0 0; color: var(--color-text-secondary); font-size: 13px; line-height: 1.6; }
@media (max-width: 600px) { .alarm-kpis { grid-template-columns: 1fr; } }
</style>
