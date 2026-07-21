<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import { fineApi, type Fine, type FineStatus } from '@/api/system/fine'
import { userApi, type User } from '@/api/system/user'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const isSuperAdmin = computed(() => auth.user?.roles.includes('SUPER_ADMIN') ?? false)
const loading = ref(false)
const rows = ref<Fine[]>([])
const total = ref(0)
const commonUsers = ref<User[]>([])
const issueDialog = ref(false)
const query = reactive({ keyword: '', status: '', page: 1, size: 10 })
const form = reactive({ userId: undefined as number | undefined, reason: '未佩戴安全头盔' })

const statusMeta: Record<FineStatus, { label: string; type: 'warning' | 'primary' | 'success' }> = {
  UNPAID: { label: '待缴费', type: 'warning' },
  PAYING: { label: '支付确认中', type: 'primary' },
  PAID: { label: '已缴费', type: 'success' },
}

async function load() {
  loading.value = true
  try {
    const params = { ...query, keyword: query.keyword || undefined }
    const result = isSuperAdmin.value
      ? await fineApi.adminList(params)
      : await fineApi.mine({ status: query.status, page: query.page, size: query.size })
    rows.value = result.records
    total.value = result.total
  } finally {
    loading.value = false
  }
}

async function loadUsers() {
  if (!isSuperAdmin.value) return
  const result = await userApi.list({ status: 'ENABLED', page: 1, size: 100 })
  commonUsers.value = result.records.filter((user) =>
    user.roles.length === 1 && user.roles[0]?.roleCode === 'COMMON_USER',
  )
}

function openIssue() {
  Object.assign(form, { userId: undefined, reason: '未佩戴安全头盔' })
  issueDialog.value = true
}

async function issue() {
  if (!form.userId) {
    ElMessage.warning('请选择普通用户')
    return
  }
  const user = commonUsers.value.find((item) => item.id === form.userId)
  await ElMessageBox.confirm(
    `确认向“${user?.realName ?? ''}”开具 0.01 元未佩戴安全头盔违规缴费单吗？`,
    '开具确认',
    { type: 'warning' },
  )
  await fineApi.issue({ userId: form.userId, reason: form.reason })
  issueDialog.value = false
  ElMessage.success('违规缴费单已开具')
  await load()
}

async function pay(row: Fine) {
  const popup = window.open('', '_blank')
  if (!popup) {
    ElMessage.warning('浏览器阻止了支付窗口，请允许本站打开弹窗后重试')
    return
  }
  popup.document.write('<p style="font-family:sans-serif;padding:24px">正在打开支付宝沙箱收银台…</p>')
  try {
    const result = await fineApi.payment(row.id)
    popup.document.open()
    popup.document.write(result.formHtml)
    popup.document.close()
    row.status = 'PAYING'
  } catch (error) {
    popup.close()
    throw error
  }
}

async function synchronize(row: Fine) {
  const latest = await fineApi.synchronize(row.id)
  Object.assign(row, latest)
  ElMessage.success(latest.status === 'PAID' ? '支付状态已确认' : '尚未查询到支付成功记录')
}

function formatTime(value?: string) {
  return value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—'
}

onMounted(async () => {
  await Promise.all([load(), loadUsers()])
})
</script>

<template>
  <div class="page">
    <PageHeader
      title="违规缴费（模拟）"
      :description="isSuperAdmin ? '向普通用户开具未佩戴安全头盔违规缴费单' : '查看并缴纳自己的安全违规缴费单'"
    >
      <el-button v-if="isSuperAdmin" type="primary" @click="openIssue">开具缴费单</el-button>
    </PageHeader>

    <el-alert
      title="当前为支付宝沙箱演示，单笔金额固定为 0.01 元，不会扣除真实资金。"
      type="info"
      :closable="false"
      show-icon
    />

    <div class="card search-card">
      <el-form inline>
        <el-form-item v-if="isSuperAdmin" label="用户/单号">
          <el-input v-model="query.keyword" clearable placeholder="用户名、姓名或缴费单号" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.status" clearable style="width: 140px">
            <el-option label="待缴费" value="UNPAID" />
            <el-option label="支付确认中" value="PAYING" />
            <el-option label="已缴费" value="PAID" />
          </el-select>
        </el-form-item>
        <el-button type="primary" @click="query.page = 1; load()">查询</el-button>
        <el-button @click="Object.assign(query, { keyword: '', status: '', page: 1 }); load()">重置</el-button>
      </el-form>
    </div>

    <div class="card table-card">
      <div class="table-actions">
        <b>{{ isSuperAdmin ? '全部缴费单' : '我的缴费单' }}</b>
        <span class="muted">共 {{ total }} 条记录</span>
      </div>
      <el-table v-loading="loading" :data="rows">
        <el-table-column prop="fineNo" label="缴费单号" min-width="190" />
        <el-table-column v-if="isSuperAdmin" label="普通用户" min-width="140">
          <template #default="scope">
            <div>{{ scope.row.realName }}</div>
            <small class="muted">@{{ scope.row.username }}</small>
          </template>
        </el-table-column>
        <el-table-column prop="reason" label="违规原因" min-width="170" />
        <el-table-column label="金额" width="100">
          <template #default="scope"><b>¥{{ Number(scope.row.amount).toFixed(2) }}</b></template>
        </el-table-column>
        <el-table-column label="状态" width="120">
          <template #default="scope">
            <el-tag :type="statusMeta[scope.row.status as FineStatus].type">
              {{ statusMeta[scope.row.status as FineStatus].label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="isSuperAdmin" prop="issuerName" label="开具人" width="120" />
        <el-table-column label="开具时间" width="180">
          <template #default="scope">{{ formatTime(scope.row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="缴费时间" width="180">
          <template #default="scope">{{ formatTime(scope.row.paidAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" fixed="right" width="190">
          <template #default="scope">
            <el-button
              v-if="!isSuperAdmin && scope.row.status !== 'PAID'"
              link
              type="primary"
              @click="pay(scope.row)"
            >
              支付宝缴费
            </el-button>
            <el-button
              v-if="scope.row.status === 'PAYING'"
              link
              type="primary"
              @click="synchronize(scope.row)"
            >
              同步状态
            </el-button>
            <span v-if="scope.row.status === 'PAID'" class="muted">已完成</span>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        v-model:current-page="query.page"
        v-model:page-size="query.size"
        :total="total"
        layout="total, sizes, prev, pager, next"
        style="justify-content: flex-end; margin-top: 16px"
        @change="load"
      />
    </div>

    <el-dialog v-model="issueDialog" title="开具违规缴费单" width="520px">
      <el-form :model="form" label-width="90px">
        <el-form-item label="普通用户" required>
          <el-select v-model="form.userId" filterable class="full-width" placeholder="选择普通用户">
            <el-option
              v-for="user in commonUsers"
              :key="user.id"
              :label="`${user.realName}（${user.username}）`"
              :value="user.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="违规原因" required>
          <el-input v-model="form.reason" maxlength="255" show-word-limit />
        </el-form-item>
        <el-form-item label="缴费金额">
          <el-input model-value="¥0.01" disabled />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="issueDialog = false">取消</el-button>
        <el-button type="primary" @click="issue">确认开具</el-button>
      </template>
    </el-dialog>
  </div>
</template>
