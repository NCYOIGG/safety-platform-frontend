import { ref } from 'vue'
import { defineStore } from 'pinia'
import { menuApi } from '@/api/system/menu'
import { useAuthStore } from '@/stores/auth'
import type { MenuItem } from '@/types/api'
import { installDynamicRoutes, removeDynamicRoutes } from '@/router/dynamicRoutes'
import { augmentMonitoringMenus } from '@/router/monitoringMenus'

export const usePermissionStore = defineStore('permission', () => {
  const menus = ref<MenuItem[]>([])
  const loaded = ref(false)

  async function loadMenus() {
    const serverMenus = await menuApi.current()
    menus.value = augmentMonitoringMenus(serverMenus, useAuthStore().hasPermission('resource:device:list'))
    installDynamicRoutes(menus.value)
    loaded.value = true
  }

  function reset() {
    menus.value = []
    loaded.value = false
    removeDynamicRoutes()
  }

  return { menus, loaded, loadMenus, reset }
})
