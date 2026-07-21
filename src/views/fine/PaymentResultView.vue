<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { fineApi, type Fine } from '@/api/system/fine'

const route = useRoute()
const router = useRouter()
const fine = ref<Fine>()
const checking = ref(true)
const attempts = ref(0)
let timer: number | undefined
const fineId = computed(() => Number(route.query.fineId))

async function check() {
  if (!Number.isInteger(fineId.value) || fineId.value <= 0) {
    checking.value = false
    return
  }
  try {
    fine.value = await fineApi.synchronize(fineId.value)
    attempts.value += 1
    if (fine.value.status !== 'PAID' && attempts.value < 10) {
      timer = window.setTimeout(check, 2000)
    } else {
      checking.value = false
    }
  } catch {
    checking.value = false
  }
}

onMounted(check)
onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <div class="result-page">
    <el-result
      v-if="fine?.status === 'PAID'"
      icon="success"
      title="缴费成功"
      :sub-title="`缴费单 ${fine.fineNo} 已完成，金额 ¥${Number(fine.amount).toFixed(2)}`"
    >
      <template #extra><el-button type="primary" @click="router.push('/fines')">返回缴费列表</el-button></template>
    </el-result>
    <el-result
      v-else-if="checking"
      icon="info"
      title="正在确认支付结果"
      sub-title="请勿关闭页面，系统正在向支付宝沙箱查询交易状态"
    >
      <template #extra><span class="spinner" aria-label="loading" /></template>
    </el-result>
    <el-result
      v-else
      icon="warning"
      title="暂未确认支付成功"
      sub-title="如果已经付款，可返回列表后点击“同步状态”再次查询"
    >
      <template #extra>
        <el-button @click="check">重新查询</el-button>
        <el-button type="primary" @click="router.push('/fines')">返回缴费列表</el-button>
      </template>
    </el-result>
  </div>
</template>

<style scoped>
.result-page { min-height: 100vh; display: grid; place-items: center; background: #f5f7fa; }
.result-page :deep(.el-result) { width: min(680px, 92vw); background: #fff; border-radius: 12px; }
.spinner { display: inline-block; width: 28px; height: 28px; border: 3px solid #d9ecff; border-top-color: #409eff; border-radius: 50%; animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>
