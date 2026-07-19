<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { siteApi } from '@/api/resource/site'
import type { OptionItem } from '@/types/api'
defineProps<{ loading?: boolean }>()
const model = defineModel<{ siteId: number; range: [string, string] | [] }>({ required: true })
const emit = defineEmits<{ search: []; reset: [] }>()
const sites = ref<OptionItem[]>([])
const siteLoading = ref(false)
async function loadSites() { siteLoading.value = true; try { sites.value = await siteApi.options(); if (sites.value.length && !sites.value.some(site => site.id === model.value.siteId)) model.value = { ...model.value, siteId: sites.value[0]!.id } } catch { sites.value = [] } finally { siteLoading.value = false } }
function search() { if (!sites.value.some(site => site.id === model.value.siteId)) { ElMessage.warning('未找到该施工场地，请选择已配置的施工场地后再查询。'); return } emit('search') }
function reset() { model.value = { siteId: sites.value[0]?.id || 1, range: [] }; emit('reset') }
onMounted(loadSites)
</script>
<template><el-form inline class="environment-search" @submit.prevent="search"><el-form-item label="施工场地"><el-select v-model="model.siteId" :loading="siteLoading" placeholder="请选择施工场地" filterable><el-option v-for="site in sites" :key="site.id" :label="site.name" :value="site.id" /></el-select></el-form-item><el-form-item label="采集时间"><el-date-picker v-model="model.range" type="datetimerange" :locale="zhCn" value-format="YYYY-MM-DDTHH:mm:ss" range-separator="至" start-placeholder="开始时间" end-placeholder="结束时间" /></el-form-item><el-form-item><el-button type="primary" :loading="loading" native-type="submit">查询</el-button><el-button @click="reset">重置</el-button></el-form-item></el-form></template>
<style scoped>.environment-search{margin-bottom:-18px}.el-select{width:210px}</style>
