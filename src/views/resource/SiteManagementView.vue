<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { siteApi, type Site } from '@/api/resource/site'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import SiteLocationPicker from '@/components/site-map/SiteLocationPicker.vue'
import StatusTag from '@/components/StatusTag/StatusTag.vue'

const rows = ref<Site[]>([])
const total = ref(0)
const loading = ref(false)
const dialog = ref(false)
const editing = ref<Site | null>(null)

const query = reactive({
  keyword: '',
  status: '',
  page: 1,
  size: 10,
})

const empty = {
  siteCode: '',
  siteName: '',
  address: '',
  managerName: '',
  managerPhone: '',
  longitude: undefined as number | undefined,
  latitude: undefined as number | undefined,
  startDate: '',
  plannedEndDate: '',
  status: 'ENABLED',
  description: '',
}

const form = reactive({ ...empty })

async function load() {
  loading.value = true
  try {
    const result = await siteApi.list(query)
    rows.value = result.records
    total.value = result.total
  } finally {
    loading.value = false
  }
}

onMounted(load)

function open(row?: Site) {
  editing.value = row ?? null
  Object.assign(form, row ?? empty)
  dialog.value = true
}

async function save() {
  if (editing.value) {
    await siteApi.update(editing.value.id, form)
  } else {
    await siteApi.create(form)
  }
  dialog.value = false
  ElMessage.success('保存成功')
  await load()
}

async function remove(row: Site) {
  await ElMessageBox.confirm(`确定删除场地“${row.siteName}”吗？`, '删除确认', {
    type: 'warning',
  })
  await siteApi.remove(row.id)
  await load()
}

async function toggle(row: Site) {
  await siteApi.status(row.id, row.status === 'ENABLED' ? 'DISABLED' : 'ENABLED')
  await load()
}

function resetQuery() {
  query.keyword = ''
  query.status = ''
  query.page = 1
  load()
}
</script>

<template>
  <div class="page">
    <PageHeader title="场地管理" description="维护施工项目基础资料、地理位置与项目周期">
      <el-button type="primary" @click="open()">新增场地</el-button>
    </PageHeader>

    <div class="card search-card">
      <el-form inline>
        <el-form-item label="关键词">
          <el-input v-model="query.keyword" placeholder="场地编号或名称" clearable />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable style="width: 120px">
            <el-option label="启用" value="ENABLED" />
            <el-option label="停用" value="DISABLED" />
          </el-select>
        </el-form-item>
        <el-button type="primary" @click="load">查询</el-button>
        <el-button @click="resetQuery">重置</el-button>
      </el-form>
    </div>

    <div class="card table-card">
      <div class="table-actions">
        <b>施工场地列表</b>
        <span class="muted">共 {{ total }} 条记录</span>
      </div>
      <el-table v-loading="loading" :data="rows">
        <el-table-column prop="siteCode" label="场地编号" />
        <el-table-column prop="siteName" label="场地名称" min-width="160" />
        <el-table-column
          prop="address"
          label="场地地址"
          min-width="220"
          show-overflow-tooltip
        />
        <el-table-column prop="managerName" label="项目负责人" />
        <el-table-column prop="managerPhone" label="联系电话" />
        <el-table-column prop="startDate" label="开工日期" />
        <el-table-column prop="plannedEndDate" label="计划结束日期" />
        <el-table-column label="状态">
          <template #default="scope">
            <StatusTag :status="scope.row.status" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="190">
          <template #default="scope">
            <el-button link type="primary" @click="open(scope.row)">编辑</el-button>
            <el-button
              link
              :type="scope.row.status === 'ENABLED' ? 'warning' : 'success'"
              @click="toggle(scope.row)"
            >
              {{ scope.row.status === 'ENABLED' ? '停用' : '启用' }}
            </el-button>
            <el-button link type="danger" @click="remove(scope.row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        v-model:current-page="query.page"
        v-model:page-size="query.size"
        :total="total"
        layout="total,sizes,prev,pager,next"
        style="justify-content: flex-end; margin-top: 16px"
        @change="load"
      />
    </div>

    <el-dialog
      v-model="dialog"
      :title="editing ? '编辑场地' : '新增场地'"
      width="860px"
      destroy-on-close
      class="site-edit-dialog"
    >
      <el-form :model="form" label-width="100px">
        <div class="grid">
          <el-form-item label="场地编号" required>
            <el-input v-model="form.siteCode" />
          </el-form-item>
          <el-form-item label="场地名称" required>
            <el-input v-model="form.siteName" />
          </el-form-item>
          <el-form-item class="wide" label="场地地址" required>
            <el-input
              v-model="form.address"
              placeholder="填写完整地址后可使用下方“按地址定位”"
            />
          </el-form-item>
          <el-form-item label="项目负责人">
            <el-input v-model="form.managerName" />
          </el-form-item>
          <el-form-item label="联系电话">
            <el-input v-model="form.managerPhone" />
          </el-form-item>
          <el-form-item label="经度">
            <el-input-number
              v-model="form.longitude"
              :precision="6"
              :controls="false"
              class="full-width"
            />
          </el-form-item>
          <el-form-item label="纬度">
            <el-input-number
              v-model="form.latitude"
              :precision="6"
              :controls="false"
              class="full-width"
            />
          </el-form-item>

          <el-form-item class="wide map-form-item" label="地图定位">
            <SiteLocationPicker
              :active="dialog"
              :longitude="form.longitude"
              :latitude="form.latitude"
              :address="form.address"
              @update:longitude="form.longitude = $event"
              @update:latitude="form.latitude = $event"
              @update:address="form.address = $event"
            />
          </el-form-item>

          <el-form-item label="开工日期">
            <el-date-picker
              v-model="form.startDate"
              value-format="YYYY-MM-DD"
              class="full-width"
            />
          </el-form-item>
          <el-form-item label="计划结束">
            <el-date-picker
              v-model="form.plannedEndDate"
              value-format="YYYY-MM-DD"
              class="full-width"
            />
          </el-form-item>
          <el-form-item class="wide" label="项目说明">
            <el-input v-model="form.description" type="textarea" :rows="3" />
          </el-form-item>
        </div>
      </el-form>

      <template #footer>
        <el-button @click="dialog = false">取消</el-button>
        <el-button type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
}

.wide {
  grid-column: 1 / -1;
}

.map-form-item :deep(.el-form-item__content) {
  display: block;
}

.site-location-picker {
  width: 100%;
}

@media (max-width: 720px) {
  .grid {
    grid-template-columns: 1fr;
  }

  .wide {
    grid-column: auto;
  }
}
</style>
