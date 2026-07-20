import { load } from '@amap/amap-jsapi-loader'
import type { AMapNamespace } from '@/types/amap'

const AMAP_VERSION = '2.0'
const AMAP_PLUGINS = ['AMap.Scale', 'AMap.ToolBar', 'AMap.Geocoder']

let amapPromise: Promise<AMapNamespace> | null = null

export function hasAmapKey() {
  return Boolean(import.meta.env.VITE_AMAP_KEY?.trim())
}

export function loadAmap(): Promise<AMapNamespace> {
  const key = import.meta.env.VITE_AMAP_KEY?.trim()
  if (!key) {
    return Promise.reject(new Error('尚未配置高德地图 Web 端 Key'))
  }

  if (!amapPromise) {
    const securityJsCode = import.meta.env.VITE_AMAP_SECURITY_CODE?.trim()
    if (securityJsCode) {
      window._AMapSecurityConfig = { securityJsCode }
    }

    amapPromise = load({
      key,
      version: AMAP_VERSION,
      plugins: AMAP_PLUGINS,
    }).then((amap: unknown) => amap as AMapNamespace)
  }

  return amapPromise
}
