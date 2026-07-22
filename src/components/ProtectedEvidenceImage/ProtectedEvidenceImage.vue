<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ImageOff, RefreshCw } from 'lucide-vue-next'
import {
  evidenceApi,
  type EvidenceImageVariant,
  type EvidenceSnapshotType,
} from '@/api/safety/evidence'

const props = withDefaults(
  defineProps<{
    evidenceId: number
    variant: EvidenceImageVariant
    snapshot?: EvidenceSnapshotType
    alt: string
    width?: number
    height?: number
  }>(),
  { width: 16, height: 9 },
)

const loading = ref(false)
const error = ref('')
const objectUrl = ref('')
let requestSequence = 0

const frameStyle = computed(() => ({ aspectRatio: `${props.width} / ${props.height}` }))

function releaseObjectUrl() {
  if (!objectUrl.value) return
  URL.revokeObjectURL(objectUrl.value)
  objectUrl.value = ''
}

async function load() {
  const sequence = ++requestSequence
  releaseObjectUrl()
  loading.value = true
  error.value = ''
  try {
    const blob = await evidenceApi.image(props.evidenceId, props.variant, props.snapshot)
    if (sequence !== requestSequence) return
    objectUrl.value = URL.createObjectURL(blob)
  } catch {
    if (sequence === requestSequence) error.value = '证据图片加载失败'
  } finally {
    if (sequence === requestSequence) loading.value = false
  }
}

watch(() => [props.evidenceId, props.variant, props.snapshot], load, { immediate: true })
onBeforeUnmount(() => {
  requestSequence += 1
  releaseObjectUrl()
})
</script>

<template>
  <div class="evidence-image-frame" :style="frameStyle">
    <div v-if="loading" v-loading="true" class="image-state" aria-label="证据图片加载中" />
    <template v-else-if="objectUrl">
      <img :src="objectUrl" :alt="alt" />
      <slot />
    </template>
    <div v-else class="image-state image-error">
      <ImageOff :size="30" aria-hidden="true" />
      <span>{{ error || '暂无证据图片' }}</span>
      <el-button :icon="RefreshCw" @click="load">重新加载</el-button>
    </div>
  </div>
</template>

<style scoped>
.evidence-image-frame {
  position: relative;
  width: 100%;
  min-height: 220px;
  overflow: hidden;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  background: #152238;
}

.evidence-image-frame img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: fill;
}

.image-state {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 220px;
  align-items: center;
  justify-content: center;
}

.image-error {
  flex-direction: column;
  gap: 12px;
  color: #cbd5e1;
  font-size: 13px;
}
</style>
