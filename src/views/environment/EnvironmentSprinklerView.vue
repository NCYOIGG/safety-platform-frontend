<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { environmentApi } from '@/api/environment'
import { useEnvironmentSites } from '@/composables/useEnvironmentSites'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import EmptyState from '@/components/environment/EmptyState.vue'
import type { SprinklerConfig, SprinklerDevice, SprinklerLink, SprinklerPlan } from '@/types/environment'

const siteId = ref(1)
const devices = ref<SprinklerDevice[]>([])
const links = ref<SprinklerLink[]>([])
const plans = ref<SprinklerPlan[]>([])
const loading = ref(false)
const failed = ref(false)
const { sites, loadingSites, siteError, loadSites } = useEnvironmentSites()

const config = ref<SprinklerConfig>({
  deviceId: 0, autoEnabled: true, controlMetric: 'PM25', startThreshold: 75, stopThreshold: 50, stopDelaySeconds: 600,
})
const link = ref<SprinklerLink>({ monitorDeviceId: 0, sprinklerDeviceId: 0, enabled: true })
const plan = ref<SprinklerPlan>({ deviceId: 0, commandType: 'START', executeTime: '08:00:00', enabled: true })

async function load() {
  loading.value = true
  failed.value = false
  const result = await Promise.allSettled([
    environmentApi.sprinklers(siteId.value),
    environmentApi.sprinklerLinks(siteId.value),
    environmentApi.sprinklerPlans(siteId.value),
  ])
  if (result[0].status === 'fulfilled') {
    devices.value = result[0].value
  } else {
    devices.value = []
    failed.value = true
  }
  links.value = result[1].status === 'fulfilled' ? result[1].value : []
  plans.value = result[2].status === 'fulfilled' ? result[2].value : []
  loading.value = false
}

async function control(device: SprinklerDevice, action: 'start' | 'stop' | 'release') {
  const text = action === 'start' ? '启动' : action === 'stop' ? '停止' : '释放人工控制'
  await ElMessageBox.confirm(`确认${text}喷淋设备？`, '喷淋控制确认')
  if (action === 'start') await environmentApi.startSprinkler(device.deviceId)
  else if (action === 'stop') await environmentApi.stopSprinkler(device.deviceId)
  else await environmentApi.releaseSprinklerManual(device.deviceId)
  ElMessage.success('控制指令已提交')
  load()
}

async function save() {
  await environmentApi.updateSprinklerConfig(config.value)
  ElMessage.success('配置已保存')
}
async function addLink() { await environmentApi.createSprinklerLink(link.value); load() }
async function addPlan() { await environmentApi.createSprinklerPlan(plan.value); load() }

async function initialize() {
  siteId.value = await loadSites(siteId.value)
  if (!siteError.value) await load()
}

onMounted(initialize)
</script>

<template>
  <div class="page">
    <PageHeader title="自动喷淋" description="管理施工现场降尘喷淋自动策略、人工控制与定时任务。">
      <el-button type="primary" :loading="loading" :disabled="!!siteError" @click="load">刷新设备</el-button>
    </PageHeader>

    <section class="card search-card">
      <el-form inline>
        <el-form-item label="施工场地">
          <el-select v-model="siteId" :loading="loadingSites" filterable placeholder="请选择施工场地">
            <el-option v-for="site in sites" :key="site.id" :label="site.name" :value="site.id" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button type="primary" :loading="loading" :disabled="!!siteError" @click="load">查询</el-button></el-form-item>
      </el-form>
      <el-alert v-if="siteError" class="site-error" type="warning" :closable="false" :title="siteError" />
    </section>

    <section class="card table-card">
      <div class="table-actions"><strong>喷淋设备状态</strong></div>
      <el-table v-if="devices.length" :data="devices">
        <el-table-column prop="deviceId" label="设备编号" />
        <el-table-column prop="deviceName" label="设备名称" />
        <el-table-column label="运行状态"><template #default="scope"><StatusTag :status="scope.row.status" /></template></el-table-column>
        <el-table-column label="自动状态"><template #default="scope">{{ scope.row.autoEnabled ? '已启用' : '已停用' }}</template></el-table-column>
        <el-table-column label="控制">
          <template #default="scope">
            <el-button link type="primary" @click="control(scope.row, 'start')">启动</el-button>
            <el-button link type="danger" @click="control(scope.row, 'stop')">停止</el-button>
            <el-button link @click="control(scope.row, 'release')">释放控制</el-button>
          </template>
        </el-table-column>
      </el-table>
      <EmptyState v-else-if="!loading" :error="failed" :title="failed ? '喷淋设备加载失败' : '暂无喷淋设备'" />
    </section>

    <section class="grid">
      <section class="card form-card">
        <h3>自动控制配置</h3>
        <el-form label-width="110px">
          <el-form-item label="喷淋设备"><el-input-number v-model="config.deviceId" :min="1" /></el-form-item>
          <el-form-item label="控制指标"><el-select v-model="config.controlMetric"><el-option label="PM2.5" value="PM25" /><el-option label="PM10" value="PM10" /></el-select></el-form-item>
          <el-form-item label="启动/停止阈值"><el-input-number v-model="config.startThreshold" /> / <el-input-number v-model="config.stopThreshold" /></el-form-item>
          <el-form-item label="延时停止(秒)"><el-input-number v-model="config.stopDelaySeconds" :min="0" /></el-form-item>
          <el-form-item label="自动控制"><el-switch v-model="config.autoEnabled" /></el-form-item>
          <el-button type="primary" @click="save">保存配置</el-button>
        </el-form>
      </section>
      <section class="card form-card">
        <h3>设备关联与计划</h3>
        <el-form inline>
          <el-input-number v-model="link.monitorDeviceId" :min="1" placeholder="监测设备" />
          <el-input-number v-model="link.sprinklerDeviceId" :min="1" placeholder="喷淋设备" />
          <el-button type="primary" @click="addLink">新增关联</el-button>
        </el-form>
        <el-form inline>
          <el-input-number v-model="plan.deviceId" :min="1" />
          <el-select v-model="plan.commandType"><el-option label="启动" value="START" /><el-option label="停止" value="STOP" /></el-select>
          <el-time-picker v-model="plan.executeTime" value-format="HH:mm:ss" />
          <el-button type="primary" @click="addPlan">新增计划</el-button>
        </el-form>
        <p>已配置 {{ links.length }} 条设备关联、{{ plans.length }} 条每日计划。</p>
      </section>
    </section>
  </div>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.form-card { padding: 20px; }
.form-card h3 { margin-top: 0; }
.el-select { width: 210px; }
.site-error { margin-top: 4px; }
@media (max-width: 900px) { .grid { grid-template-columns: 1fr; } }
</style>
