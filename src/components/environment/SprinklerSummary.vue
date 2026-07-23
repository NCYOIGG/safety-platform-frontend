<script setup lang="ts">
import { Droplets } from 'lucide-vue-next'
import type { SprinklerDevice } from '@/types/environment'
defineProps<{ devices: SprinklerDevice[]; loading?: boolean; error?: boolean }>()
const labels: Record<string, string> = { OFF: '已停止', AUTO_ON: '自动喷淋中', MANUAL_ON: '人工控制中', MANUAL_OFF: '手动关闭', STOP_PENDING: '延时停止中' }
</script>

<template>
  <section class="sprinkler-card card"><div class="card-title"><span><Droplets :size="18" /> 自动喷淋概要</span><router-link to="/environment/sprinklers">进入控制台</router-link></div><el-skeleton v-if="loading" :rows="2" animated /><template v-else-if="devices.length"><strong>{{ devices.filter(item => item.status === 'AUTO_ON' || item.status === 'MANUAL_ON').length }} 台运行中</strong><p>共 {{ devices.length }} 台喷淋设备，{{ devices.filter(item => item.autoEnabled).length }} 台已启用自动控制。</p><div class="device-status"><el-tag v-for="device in devices.slice(0, 3)" :key="device.deviceId" :type="device.status === 'MANUAL_ON' ? 'warning' : device.status === 'MANUAL_OFF' ? 'primary' : device.status === 'OFF' ? 'info' : 'success'" effect="light">{{ device.deviceName || `设备 ${device.deviceId}` }} · {{ labels[device.status] }}</el-tag></div></template><p v-else class="muted">{{ error ? '喷淋接口暂不可用' : '暂无已接入的喷淋设备' }}</p></section>
</template>

<style scoped>.sprinkler-card{padding:20px}.card-title{display:flex;justify-content:space-between;align-items:center;font-size:16px;font-weight:600}.card-title span{display:flex;align-items:center;gap:7px}.card-title a{font-size:13px;color:var(--color-primary);text-decoration:none}.sprinkler-card>strong{display:block;margin:20px 0 4px;font-size:26px}.sprinkler-card p{font-size:13px;color:var(--color-text-secondary);margin:0}.device-status{display:flex;gap:6px;flex-wrap:wrap;margin-top:14px}.muted{margin:22px 0 4px!important}</style>
