<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  HardHat,
  PowerOff,
  RadioTower,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-vue-next'
import { dashboardApi, type DashboardData } from '@/api/dashboard'
import { siteApi, type Site } from '@/api/resource/site'
import ChartCard from '@/components/ChartCard/ChartCard.vue'
import DataCard from '@/components/DataCard/DataCard.vue'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import SiteOverviewMap from '@/components/site-map/SiteOverviewMap.vue'
import { useAuthStore } from '@/stores/auth'
import { buildDemoSitePoints } from '@/utils/siteMap'

const fallbackSite: Site = {
  id: 1,
  siteCode: 'SITE-SZ-001',
  siteName: '深圳湾建设项目',
  address: '深圳市南山区科苑南路',
  managerName: '张伟',
  managerPhone: '13800000001',
  longitude: 113.947,
  latitude: 22.518,
  startDate: '2026-01-10',
  plannedEndDate: '2027-10-31',
  status: 'ENABLED',
  description: '大型综合体建设项目',
  createdAt: '2026-01-10T00:00:00',
}

const loading = ref(true)
const sites = ref<Site[]>([])
const authStore = useAuthStore()
const data = ref<DashboardData>({
  siteCount: 0,
  userCount: 0,
  roleCount: 0,
  deviceCount: 0,
  onlineCount: 0,
  offlineCount: 0,
  disabledCount: 0,
  alarmCount: 0,
  typeDistribution: {},
  siteDistribution: {},
  statusDistribution: {},
  recentDevices: [],
  recentUsers: [],
  degradedServices: [],
})

const mapPoints = computed(() => buildDemoSitePoints(sites.value[0] ?? fallbackSite))

onMounted(async () => {
  try {
    const siteRequest = authStore.hasPermission('resource:site:list')
      ? siteApi.list({ page: 1, size: 1, status: 'ENABLED' })
      : Promise.resolve(null)
    const [overviewResult, siteResult] = await Promise.allSettled([
      dashboardApi.overview(),
      siteRequest,
    ])

    if (overviewResult.status === 'fulfilled') data.value = overviewResult.value
    if (siteResult.status === 'fulfilled' && siteResult.value) {
      sites.value = siteResult.value.records
    }
  } finally {
    loading.value = false
  }
})

const typeOption = computed(() => ({
  tooltip: { trigger: 'item' },
  legend: { bottom: 0 },
  series: [
    {
      type: 'pie',
      radius: ['42%', '68%'],
      center: ['50%', '45%'],
      data: Object.entries(data.value.typeDistribution).map(([name, value]) => ({ name, value })),
    },
  ],
}))

const statusNames: Record<string, string> = { ONLINE: '在线', OFFLINE: '离线' }
const statusOption = computed(() => ({
  tooltip: { trigger: 'item' },
  legend: { bottom: 0 },
  color: ['#22c55e', '#94a3b8', '#ef4444'],
  series: [
    {
      type: 'pie',
      radius: '65%',
      data: Object.entries(data.value.statusDistribution).map(([name, value]) => ({
        name: statusNames[name] || name,
        value,
      })),
    },
  ],
}))

const siteOption = computed(() => ({
  grid: { left: 45, right: 20, top: 20, bottom: 60 },
  tooltip: { trigger: 'axis' },
  xAxis: {
    type: 'category',
    data: Object.keys(data.value.siteDistribution),
    axisLabel: { rotate: 18 },
  },
  yAxis: { type: 'value', minInterval: 1 },
  series: [
    {
      type: 'bar',
      barMaxWidth: 38,
      data: Object.values(data.value.siteDistribution),
      itemStyle: { color: '#1677ff', borderRadius: [5, 5, 0, 0] },
    },
  ],
}))

function displayTime(value: unknown) {
  return value
    ? new Date(String(value)).toLocaleString('zh-CN', { hour12: false })
    : '—'
}
</script>

<template>
  <div v-loading="loading" class="page">
    <PageHeader title="综合首页" description="施工项目、用户与设备基础数据概览">
      <el-tag v-if="data.degradedServices.length" type="warning">部分服务数据暂不可用</el-tag>
    </PageHeader>

    <div class="metrics">
      <DataCard label="施工场地" :value="data.siteCount" :icon="HardHat" color="#1677ff" />
      <DataCard label="用户总数" :value="data.userCount" :icon="Users" color="#7c3aed" />
      <DataCard label="设备总数" :value="data.deviceCount" :icon="RadioTower" color="#0891b2" />
      <DataCard label="在线设备" :value="data.onlineCount" :icon="Wifi" color="#22c55e" />
      <DataCard label="离线设备" :value="data.offlineCount" :icon="WifiOff" color="#94a3b8" />
      <DataCard label="停用设备" :value="data.disabledCount" :icon="PowerOff" color="#ef4444" />
    </div>

    <SiteOverviewMap :points="mapPoints" />

    <div class="charts">
      <ChartCard title="设备类型分布" :option="typeOption" />
      <ChartCard title="设备状态分布" :option="statusOption" />
      <ChartCard title="各施工场地设备数量" :option="siteOption" />
    </div>

    <div class="lists">
      <div class="card list">
        <h3>最近新增设备</h3>
        <el-table :data="data.recentDevices" size="small">
          <el-table-column prop="deviceName" label="设备名称" />
          <el-table-column prop="deviceCode" label="设备编号" />
          <el-table-column prop="siteName" label="所属场地" />
          <el-table-column label="新增时间" width="170">
            <template #default="scope">{{ displayTime(scope.row.createdAt) }}</template>
          </el-table-column>
        </el-table>
      </div>
      <div class="card list">
        <h3>最近新增用户</h3>
        <el-table :data="data.recentUsers" size="small">
          <el-table-column prop="realName" label="姓名" />
          <el-table-column prop="username" label="用户名" />
          <el-table-column label="注册时间" width="170">
            <template #default="scope">{{ displayTime(scope.row.createdAt) }}</template>
          </el-table-column>
        </el-table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.metrics {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 14px;
}

.charts {
  display: grid;
  grid-template-columns: 1fr 1fr 1.3fr;
  gap: 16px;
}

.lists {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.list {
  padding: 16px;
}

.list h3 {
  margin: 0 0 12px;
  font-size: 16px;
}

@media (max-width: 1450px) {
  .metrics {
    grid-template-columns: repeat(3, 1fr);
  }

  .charts {
    grid-template-columns: 1fr 1fr;
  }

  .charts > :last-child {
    grid-column: 1 / -1;
  }
}

@media (max-width: 900px) {
  .lists {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 680px) {
  .metrics,
  .charts {
    grid-template-columns: 1fr;
  }

  .charts > :last-child {
    grid-column: auto;
  }
}
</style>
