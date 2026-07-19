<script setup lang="ts">
import type { EvidenceBoundingBox, RiskType } from '@/api/safety/evidence'
import { formatConfidence, riskTypeLabels } from '@/utils/safetyLabels'

defineProps<{
  riskType: RiskType
  boxes: EvidenceBoundingBox[]
}>()

function boxStyle(box: EvidenceBoundingBox) {
  return {
    left: percent(box.x),
    top: percent(box.y),
    width: percent(box.width),
    height: percent(box.height),
  }
}

function percent(value: number) {
  return `${Number((value * 100).toFixed(6))}%`
}
</script>

<template>
  <div class="evidence-overlay" aria-hidden="true">
    <div
      v-for="box in boxes"
      :key="box.order"
      class="target-box"
      :class="{ 'label-inside': box.y < 0.08 }"
      :style="boxStyle(box)"
    >
      <span>{{ riskTypeLabels[riskType] }} {{ formatConfidence(box.confidence) }}</span>
    </div>
  </div>
</template>

<style scoped>
.evidence-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.target-box {
  position: absolute;
  min-width: 2px;
  min-height: 2px;
  border: 2px solid var(--color-danger);
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.75);
}

.target-box span {
  position: absolute;
  top: 0;
  left: 0;
  max-width: 220px;
  padding: 3px 6px;
  overflow: hidden;
  color: #fff;
  font-size: 12px;
  line-height: 1.25;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: var(--color-danger);
  transform: translateY(-100%);
}

.target-box.label-inside span {
  transform: none;
}
</style>
