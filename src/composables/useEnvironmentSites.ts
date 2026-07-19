import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { siteApi } from '@/api/resource/site'
import type { OptionItem } from '@/types/api'

export function useEnvironmentSites() {
  const sites = ref<OptionItem[]>([])
  const loadingSites = ref(false)
  const siteError = ref('')

  async function loadSites(currentSiteId: number): Promise<number> {
    loadingSites.value = true
    siteError.value = ''
    try {
      sites.value = await siteApi.options()
      if (!sites.value.length) {
        siteError.value = '暂无可选施工场地，请先在施工场地管理中配置场地。'
        return currentSiteId
      }
      return sites.value.some(site => site.id === currentSiteId) ? currentSiteId : sites.value[0]!.id
    } catch {
      sites.value = []
      siteError.value = '施工场地选项加载失败，请检查场地服务后重试。'
      ElMessage.warning(siteError.value)
      return currentSiteId
    } finally {
      loadingSites.value = false
    }
  }

  return { sites, loadingSites, siteError, loadSites }
}
