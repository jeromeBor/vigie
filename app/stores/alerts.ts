import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { ZoneAlert } from '~/utils/zoneTransitions'

export const MAX_ALERTS = 200

export const useAlertsStore = defineStore('alerts', () => {
  /** Newest first. */
  const alerts = ref<ZoneAlert[]>([])
  const unread = ref(0)

  function add(incoming: ZoneAlert[]) {
    if (incoming.length === 0) return
    alerts.value = [...incoming, ...alerts.value].slice(0, MAX_ALERTS)
    unread.value = Math.min(unread.value + incoming.length, MAX_ALERTS)
  }

  /** Alerts from a previous visit: they go last and do not count as new. */
  function restore(saved: ZoneAlert[]) {
    const known = new Set(alerts.value.map(alert => alert.id))
    alerts.value = [...alerts.value, ...saved.filter(alert => !known.has(alert.id))].slice(0, MAX_ALERTS)
  }

  function markRead() {
    unread.value = 0
  }

  function clear() {
    alerts.value = []
    unread.value = 0
  }

  return { alerts, unread, add, restore, markRead, clear }
})
