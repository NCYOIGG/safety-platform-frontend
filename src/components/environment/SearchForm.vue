<script setup lang="ts">
defineProps<{ loading?: boolean }>()
const model = defineModel<{ siteId: number; range: [string, string] | [] }>({ required: true })
const emit = defineEmits<{ search: []; reset: [] }>()
function reset() { model.value = { siteId: 1, range: [] }; emit('reset') }
</script>

<template>
  <el-form inline class="environment-search" @submit.prevent="emit('search')">
    <el-form-item label="施工场地">
      <el-input-number v-model="model.siteId" :min="1" :controls="false" aria-label="施工场地编号" />
    </el-form-item>
    <el-form-item label="采集时间">
      <el-date-picker v-model="model.range" type="datetimerange" value-format="YYYY-MM-DDTHH:mm:ss" range-separator="至" start-placeholder="开始时间" end-placeholder="结束时间" />
    </el-form-item>
    <el-form-item>
      <el-button type="primary" :loading="loading" native-type="submit">查询</el-button>
      <el-button @click="reset">重置</el-button>
    </el-form-item>
  </el-form>
</template>

<style scoped>.environment-search{margin-bottom:-18px}.el-input-number{width:130px}</style>
