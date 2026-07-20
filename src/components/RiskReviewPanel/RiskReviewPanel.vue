<script setup lang="ts">
import { ref, watch } from 'vue'
import { CircleCheck, CircleX } from 'lucide-vue-next'
import { ElMessageBox } from 'element-plus'
import type { EvidenceStatus, RiskEvidence } from '@/api/safety/evidence'
import StatusTag from '@/components/StatusTag/StatusTag.vue'
import { formatDateTime } from '@/utils/safetyLabels'

const props = defineProps<{
  evidence: RiskEvidence
  saving: boolean
}>()

const emit = defineEmits<{
  review: [decision: Extract<EvidenceStatus, 'CONFIRMED' | 'FALSE_POSITIVE'>, comment: string]
}>()

const comment = ref('')

watch(
  () => props.evidence.id,
  () => {
    comment.value = ''
  },
)

async function submit(decision: 'CONFIRMED' | 'FALSE_POSITIVE') {
  const confirmed = decision === 'CONFIRMED'
  await ElMessageBox.confirm(
    confirmed ? '确认后将生成或合并风险报警，是否继续？' : '标记为误报后不可再次复核，是否继续？',
    confirmed ? '确认风险证据' : '确认标记误报',
    {
      confirmButtonText: confirmed ? '确认风险' : '标记误报',
      cancelButtonText: '取消',
      type: confirmed ? 'warning' : 'info',
    },
  )
  emit('review', decision, comment.value.trim())
}
</script>

<template>
  <section class="review-panel">
    <div class="review-heading">
      <h3>人工复核</h3>
      <StatusTag :status="evidence.status" />
    </div>

    <template v-if="evidence.status === 'PENDING_REVIEW'">
      <el-input
        v-model="comment"
        type="textarea"
        :rows="3"
        maxlength="500"
        show-word-limit
        placeholder="填写现场核实情况或判断依据"
      />
      <div class="review-actions">
        <el-button
          v-permission="'safety:evidence:review'"
          :icon="CircleX"
          :disabled="saving"
          @click="submit('FALSE_POSITIVE')"
        >
          标记误报
        </el-button>
        <el-button
          v-permission="'safety:evidence:review'"
          type="primary"
          :icon="CircleCheck"
          :loading="saving"
          @click="submit('CONFIRMED')"
        >
          确认风险
        </el-button>
      </div>
    </template>
    <dl v-else class="review-result">
      <div><dt>复核时间</dt><dd>{{ formatDateTime(evidence.reviewedAt) }}</dd></div>
      <div><dt>复核说明</dt><dd>{{ evidence.reviewComment || '未填写' }}</dd></div>
    </dl>
  </section>
</template>

<style scoped>
.review-panel {
  padding-top: 18px;
  border-top: 1px solid var(--color-border);
}

.review-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.review-heading h3 {
  margin: 0;
  font-size: 16px;
}

.review-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 14px;
}

.review-result {
  display: grid;
  gap: 10px;
  margin: 0;
}

.review-result div {
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
  gap: 12px;
}

.review-result dt {
  color: var(--color-text-secondary);
}

.review-result dd {
  margin: 0;
  overflow-wrap: anywhere;
}
</style>
