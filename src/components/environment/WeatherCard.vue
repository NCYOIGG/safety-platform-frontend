<script setup lang="ts">
import { CloudSun, Wind } from 'lucide-vue-next'
import type { EnvironmentWeather } from '@/types/environment'
defineProps<{ weather?: EnvironmentWeather; loading?: boolean; error?: boolean }>()
</script>

<template>
  <section class="weather-card card">
    <div class="card-title"><span>施工现场天气</span><el-tag v-if="weather?.degraded" type="warning" effect="light">缓存降级</el-tag></div>
    <el-skeleton v-if="loading" :rows="3" animated />
    <div v-else-if="weather" class="weather-content"><CloudSun :size="35" color="#13c2c2" /><div><strong>{{ weather.temperature }}°C</strong><span>{{ weather.description || '天气信息待补充' }}</span></div><dl><div><dt>湿度</dt><dd>{{ weather.humidity }}%</dd></div><div><dt><Wind :size="13" /> 风力</dt><dd>{{ weather.windLevel || weather.windSpeed || '—' }}</dd></div></dl><small>{{ weather.degraded ? '天气服务不可用，展示最近缓存数据。' : `数据来源：${weather.source || '环境服务'}` }}</small></div>
    <p v-else class="muted">{{ error ? '天气接口暂不可用' : '暂无天气数据' }}</p>
  </section>
</template>

<style scoped>.weather-card{padding:20px}.card-title{display:flex;justify-content:space-between;align-items:center;font-size:16px;font-weight:600}.weather-content{display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:center;margin-top:16px}.weather-content strong,.weather-content span{display:block}.weather-content strong{font-size:28px}.weather-content span,small{font-size:13px;color:var(--color-text-secondary)}dl{grid-column:1/-1;display:flex;gap:32px;margin:5px 0 0;padding-top:13px;border-top:1px solid var(--color-border)}dt{font-size:12px;color:var(--color-text-secondary);display:flex;align-items:center;gap:4px}dd{margin:3px 0 0;font-size:14px;font-weight:600}.weather-content small{grid-column:1/-1}.muted{margin:22px 0 4px;font-size:13px}</style>
