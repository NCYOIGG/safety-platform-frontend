<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import MainLayout from '@/layouts/MainLayout.vue'
import ImmersiveLandingView from '@/views/landing/ImmersiveLandingView.vue'

const route = useRoute()
const isLanding = computed(() => route.name === 'Root')
</script>

<template>
  <ImmersiveLandingView v-if="isLanding" />
  <MainLayout v-else />
</template>
