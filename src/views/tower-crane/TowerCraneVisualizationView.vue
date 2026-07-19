<script setup lang="ts">
import { computed, ref } from 'vue'
import { Boxes, CircleAlert, MoveDown, MoveHorizontal, Rotate3D, RotateCcw } from 'lucide-vue-next'
import PageHeader from '@/components/PageHeader/PageHeader.vue'
import CraneModelViewer from '@/components/tower-crane/CraneModelViewer.vue'

const modelState = ref<'loading' | 'ready' | 'error'>('loading')
const modelNodes = ref(0)
const motionReady = ref(false)
const modelMessage = ref('正在加载模型资源')

const boomAngle = ref(0)
const trolleyPosition = ref(12)
const hookHeight = ref(12)

const modelTag = computed(() => {
  if (modelState.value === 'ready') return { label: '模型就绪', type: 'success' as const }
  if (modelState.value === 'error') return { label: '加载异常', type: 'danger' as const }
  return { label: '加载中', type: 'primary' as const }
})

function handleLoaded(nodeCount: number) {
  modelState.value = 'ready'
  modelNodes.value = nodeCount
  modelMessage.value = 'GLB 模型已载入 Three.js 场景'
}

function handleMotionReady() {
  motionReady.value = true
  modelMessage.value = '回转、小车、吊索和吊钩映射已就绪'
}

function handleError(message: string) {
  modelState.value = 'error'
  modelMessage.value = message
}

function resetMotion() {
  boomAngle.value = 0
  trolleyPosition.value = 12
  hookHeight.value = 12
}
</script>

<template>
  <div class="page tower-crane-page">
    <PageHeader title="塔吊安全预测与3D可视化" description="查看塔吊模型并验证运行参数联动">
      <el-button :disabled="!motionReady" @click="resetMotion">
        <RotateCcw :size="16" />重置演示
      </el-button>
    </PageHeader>

    <section class="device-summary card">
      <div class="device-identity">
        <span class="device-icon"><Boxes :size="21" /></span>
        <div><small>当前模型</small><strong>塔式起重机 GLB</strong></div>
      </div>
      <dl>
        <div>
          <dt>模型状态</dt>
          <dd>
            <el-tag :type="modelTag.type" effect="light" round>{{ modelTag.label }}</el-tag>
          </dd>
        </div>
        <div>
          <dt>场景节点</dt>
          <dd>{{ modelNodes || '--' }}</dd>
        </div>
        <div>
          <dt>动画映射</dt>
          <dd>
            <el-tag :type="motionReady ? 'success' : 'info'" effect="light" round>{{
              motionReady ? '已就绪' : '待加载'
            }}</el-tag>
          </dd>
        </div>
        <div>
          <dt>数据来源</dt>
          <dd><el-tag type="primary" effect="plain" round>联动演示</el-tag></dd>
        </div>
      </dl>
    </section>

    <div class="visualization-grid">
      <aside class="scene-panel card">
        <header class="panel-header">
          <div>
            <h2>场景结构</h2>
            <p>运行时重组的动画节点</p>
          </div>
        </header>
        <div class="scene-tree">
          <div class="tree-row root"><Boxes :size="16" /><span>塔吊模型</span></div>
          <div class="tree-branch">
            <div class="tree-row"><span class="tree-dot fixed"></span><span>固定塔身</span></div>
            <div class="tree-row"><span class="tree-dot driven"></span><span>回转中心</span></div>
            <div class="tree-row">
              <span class="tree-dot driven"></span><span>吊臂与配重臂</span>
            </div>
            <div class="tree-row"><span class="tree-dot driven"></span><span>小车锚点</span></div>
            <div class="tree-row">
              <span class="tree-dot generated"></span><span>程序化吊索与吊钩</span>
            </div>
          </div>
        </div>
        <div class="legend">
          <span><i class="fixed"></i>固定结构</span>
          <span><i class="driven"></i>参数驱动</span>
          <span><i class="generated"></i>程序生成</span>
        </div>
      </aside>

      <main class="model-panel card">
        <CraneModelViewer
          :boom-angle="boomAngle"
          :trolley-position="trolleyPosition"
          :hook-height="hookHeight"
          @loaded="handleLoaded"
          @motion-ready="handleMotionReady"
          @error="handleError"
        />
      </main>

      <aside class="control-panel card">
        <header class="panel-header control-header">
          <div>
            <h2>参数联动</h2>
            <p>演示参数，不代表实时遥测</p>
          </div>
          <el-tag type="primary" effect="plain" round>演示</el-tag>
        </header>

        <div class="control-list">
          <label class="motion-control">
            <span class="control-title"
              ><i><Rotate3D :size="16" /></i><b>吊臂角度</b
              ><output>{{ boomAngle.toFixed(0) }}°</output></span
            >
            <input
              v-model.number="boomAngle"
              :disabled="!motionReady"
              type="range"
              min="-180"
              max="180"
              step="1"
            />
            <span class="range-labels"
              ><small>-180°</small><small>0°</small><small>180°</small></span
            >
          </label>

          <label class="motion-control">
            <span class="control-title"
              ><i><MoveHorizontal :size="16" /></i><b>小车位置</b
              ><output>{{ trolleyPosition.toFixed(1) }} m</output></span
            >
            <input
              v-model.number="trolleyPosition"
              :disabled="!motionReady"
              type="range"
              min="4"
              max="24"
              step="0.1"
            />
            <span class="range-labels"
              ><small>近塔身</small><small>中部</small><small>臂端</small></span
            >
          </label>

          <label class="motion-control">
            <span class="control-title"
              ><i><MoveDown :size="16" /></i><b>吊钩离地高度</b
              ><output>{{ hookHeight.toFixed(1) }} m</output></span
            >
            <input
              v-model.number="hookHeight"
              :disabled="!motionReady"
              type="range"
              min="3"
              max="30"
              step="0.1"
            />
            <span class="range-labels"
              ><small>3 m</small><small>16.5 m</small><small>30 m</small></span
            >
          </label>
        </div>

        <div class="motion-readout">
          <div>
            <span>回转角</span><strong>{{ boomAngle.toFixed(0) }}<small>°</small></strong>
          </div>
          <div>
            <span>工作幅度</span><strong>{{ trolleyPosition.toFixed(1) }}<small>m</small></strong>
          </div>
          <div>
            <span>吊钩高度</span><strong>{{ hookHeight.toFixed(1) }}<small>m</small></strong>
          </div>
        </div>

        <div class="prediction-note">
          <CircleAlert :size="17" />
          <p>
            联调后，这三个参数将由塔吊遥测数据更新；当前滑块仅用于验证模型坐标、旋转中心和部件联动。
          </p>
        </div>
      </aside>
    </div>

    <section class="runtime-strip card">
      <span>模型状态</span><strong>{{ modelMessage }}</strong>
      <span class="runtime-separator"></span>
      <span>回转中心</span><strong>{{ motionReady ? 'Box021 自动定位' : '等待模型' }}</strong>
      <span class="runtime-separator"></span>
      <span>动画刷新</span><strong>逐帧平滑插值</strong>
    </section>
  </div>
</template>

<style scoped>
.tower-crane-page {
  min-width: 1040px;
}
.device-summary {
  display: flex;
  align-items: center;
  min-height: 76px;
  padding: 14px 18px;
  gap: 28px;
}
.device-identity {
  display: flex;
  align-items: center;
  min-width: 250px;
  gap: 12px;
}
.device-icon {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  color: var(--color-primary);
  background: #eaf3ff;
  border-radius: 8px;
}
.device-identity div {
  display: grid;
  gap: 3px;
}
.device-identity small,
dt {
  color: var(--color-text-muted);
  font-size: 12px;
}
.device-identity strong {
  font-size: 15px;
  font-weight: 600;
}
dl {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(4, minmax(110px, 1fr));
  margin: 0;
}
dl > div {
  padding: 0 18px;
  border-left: 1px solid var(--color-border);
}
dt {
  margin-bottom: 7px;
}
dd {
  min-height: 24px;
  margin: 0;
  color: var(--color-text-primary);
  font-size: 13px;
  font-weight: 500;
}

.visualization-grid {
  display: grid;
  grid-template-columns: 210px minmax(520px, 1fr) 300px;
  min-height: 590px;
  gap: 16px;
}
.scene-panel,
.control-panel {
  padding: 18px;
}
.model-panel {
  overflow: hidden;
}
.panel-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--color-border);
}
.panel-header h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.panel-header p {
  margin: 4px 0 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.scene-tree {
  padding: 14px 0;
}
.tree-row {
  display: flex;
  align-items: center;
  min-height: 36px;
  gap: 8px;
  color: #475569;
  font-size: 13px;
}
.tree-row.root {
  color: var(--color-text-primary);
  font-weight: 600;
}
.tree-branch {
  padding-left: 12px;
  margin-left: 7px;
  border-left: 1px solid #dce5ef;
}
.tree-dot,
.legend i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}
.fixed {
  background: #94a3b8;
}
.driven {
  background: var(--color-primary);
}
.generated {
  background: var(--color-cyan);
}
.legend {
  display: grid;
  padding-top: 14px;
  gap: 10px;
  border-top: 1px solid var(--color-border);
}
.legend span {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-text-secondary);
  font-size: 12px;
}

.control-list {
  display: grid;
  gap: 4px;
  padding-top: 10px;
}
.motion-control {
  display: grid;
  padding: 15px 0;
  gap: 12px;
  border-bottom: 1px solid #edf1f6;
}
.control-title {
  display: grid;
  grid-template-columns: 28px 1fr auto;
  align-items: center;
  gap: 7px;
}
.control-title i {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  color: var(--color-primary);
  background: #eff6ff;
  border-radius: 6px;
}
.control-title b {
  font-size: 13px;
  font-weight: 500;
}
.control-title output {
  color: var(--color-text-primary);
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.motion-control input {
  width: 100%;
  height: 4px;
  margin: 0;
  accent-color: var(--color-primary);
  cursor: pointer;
}
.motion-control input:disabled {
  cursor: wait;
  opacity: 0.45;
}
.range-labels {
  display: flex;
  justify-content: space-between;
  color: var(--color-text-muted);
}
.range-labels small {
  font-size: 10px;
}

.motion-readout {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  margin-top: 16px;
  background: #f8fafc;
  border: 1px solid var(--color-border);
  border-radius: 7px;
}
.motion-readout > div {
  display: grid;
  padding: 11px 8px;
  gap: 5px;
  text-align: center;
  border-left: 1px solid var(--color-border);
}
.motion-readout > div:first-child {
  border-left: 0;
}
.motion-readout span {
  color: var(--color-text-secondary);
  font-size: 10px;
}
.motion-readout strong {
  font-size: 15px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.motion-readout small {
  margin-left: 2px;
  color: var(--color-text-muted);
  font-size: 10px;
  font-weight: 400;
}

.prediction-note {
  display: flex;
  align-items: flex-start;
  padding: 11px;
  margin-top: 14px;
  gap: 8px;
  color: #1d4ed8;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  border-radius: 7px;
}
.prediction-note svg {
  flex: 0 0 auto;
  margin-top: 1px;
}
.prediction-note p {
  margin: 0;
  color: #375b91;
  font-size: 11px;
  line-height: 1.55;
}

.runtime-strip {
  display: flex;
  align-items: center;
  min-height: 54px;
  padding: 0 18px;
  gap: 10px;
}
.runtime-strip span {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.runtime-strip strong {
  color: var(--color-text-primary);
  font-size: 12px;
  font-weight: 500;
}
.runtime-separator {
  width: 1px;
  height: 22px;
  margin: 0 14px;
  background: var(--color-border);
}

@media (max-width: 1280px) {
  .visualization-grid {
    grid-template-columns: 190px minmax(500px, 1fr) 285px;
  }
}
</style>
