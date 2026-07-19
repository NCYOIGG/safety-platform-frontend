import { onBeforeUnmount, ref } from 'vue'
import { tokenStorage } from '@/api/request'
import type { MonitoringEvent } from '@/types/deviceMonitoring'

interface Subscription {
  deviceIds: number[]
  siteIds: number[]
}

function socketUrl() {
  const configured = import.meta.env.VITE_WS_BASE_URL as string | undefined
  const base = configured || window.location.origin
  const url = new URL('/ws/resources/devices', base)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  const token = tokenStorage.get()
  if (token) url.searchParams.set('access_token', token)
  return url.toString()
}

export function useDeviceMonitoringSocket(onEvent: (event: MonitoringEvent) => void) {
  const connected = ref(false)
  let socket: WebSocket | undefined
  let retryTimer: number | undefined
  let pingTimer: number | undefined
  let stopped = false
  let subscription: Subscription = { deviceIds: [], siteIds: [] }

  function sendSubscription() {
    if (socket?.readyState !== WebSocket.OPEN) return
    if (!subscription.deviceIds.length && !subscription.siteIds.length) return
    socket.send(JSON.stringify({ action: 'subscribe', ...subscription }))
  }

  function scheduleReconnect() {
    if (stopped || retryTimer) return
    retryTimer = window.setTimeout(() => {
      retryTimer = undefined
      connect()
    }, 3000)
  }

  function connect() {
    if (stopped || socket?.readyState === WebSocket.OPEN || socket?.readyState === WebSocket.CONNECTING) return
    socket = new WebSocket(socketUrl())
    socket.onopen = () => {
      connected.value = true
      sendSubscription()
      pingTimer = window.setInterval(() => {
        if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ action: 'ping' }))
      }, 25000)
    }
    socket.onmessage = (message) => {
      try {
        const event = JSON.parse(message.data) as MonitoringEvent
        if (!['CONNECTED', 'SUBSCRIBED', 'UNSUBSCRIBED', 'PONG'].includes(event.type)) onEvent(event)
      } catch {
        // Ignore malformed push messages; polling remains available as a fallback.
      }
    }
    socket.onclose = () => {
      connected.value = false
      if (pingTimer) window.clearInterval(pingTimer)
      pingTimer = undefined
      socket = undefined
      scheduleReconnect()
    }
    socket.onerror = () => socket?.close()
  }

  function subscribe(next: Subscription) {
    subscription = {
      deviceIds: [...new Set(next.deviceIds.filter((id) => id > 0))],
      siteIds: [...new Set(next.siteIds.filter((id) => id > 0))],
    }
    if (!socket || socket.readyState === WebSocket.CLOSED) connect()
    else sendSubscription()
  }

  function close() {
    stopped = true
    if (retryTimer) window.clearTimeout(retryTimer)
    if (pingTimer) window.clearInterval(pingTimer)
    socket?.close()
    socket = undefined
  }

  onBeforeUnmount(close)
  return { connected, connect, subscribe, close }
}
