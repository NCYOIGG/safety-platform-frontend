<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useAppStore } from '@/stores/app'
import AppHeader from '@/components/AppHeader/AppHeader.vue'
import AppSidebar from '@/components/AppSidebar/AppSidebar.vue'

const route = useRoute()
const app = useAppStore()
const style = computed(() => ({ marginLeft: app.sidebarCollapsed ? '64px' : '232px' }))
let narrowLayout = false

function syncSidebarBreakpoint() {
  const next = window.innerWidth < 1100
  if (next !== narrowLayout) {
    narrowLayout = next
    app.setSidebarCollapsed(next)
  }
}

onMounted(() => {
  syncSidebarBreakpoint()
  window.addEventListener('resize', syncSidebarBreakpoint)
})
onBeforeUnmount(() => window.removeEventListener('resize', syncSidebarBreakpoint))
</script>

<template>
  <AppHeader />
  <AppSidebar />
  <main class="main" :style="style">
    <el-breadcrumb separator="/"><el-breadcrumb-item>管理平台</el-breadcrumb-item><el-breadcrumb-item>{{ route.meta.title }}</el-breadcrumb-item></el-breadcrumb>
    <router-view v-slot="{ Component }"><transition name="fade" mode="out-in"><component :is="Component" /></transition></router-view>
  </main>
</template>

<style scoped>
.main { min-height: 100%; padding: 84px 20px 24px; transition: margin-left .2s; }
.el-breadcrumb { margin-bottom: 16px; }
.fade-enter-active,.fade-leave-active { transition: opacity .15s; }
.fade-enter-from,.fade-leave-to { opacity: 0; }
@media (max-width: 760px) { .main { padding: 78px 12px 18px; } }
</style>
