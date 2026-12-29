import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import type { StreamStatus } from '~/services/fleetStream'
import type { LonLat } from '#shared/geo'

/** What a click on the chart means right now. */
export type ChartMode = 'browse' | 'draw-zone' | 'divert'

export const useInterfaceStore = defineStore('interface', () => {
  const mode = ref<ChartMode>('browse')
  const stream = ref<StreamStatus>('connecting')
  const online = ref(true)
  /**
   * A finished drawing waiting for a name. Shallow: it ends up in IndexedDB, which
   * cannot clone the proxies a deep ref would wrap it in.
   */
  const draftRing = shallowRef<LonLat[] | null>(null)
  const notice = ref<string | null>(null)
  /** Set to ask the chart to move; a new object each time, so the same place can be asked for twice. */
  const focus = shallowRef<{ points: LonLat[] } | null>(null)

  function setMode(next: ChartMode) {
    mode.value = next
  }

  function notify(message: string) {
    notice.value = message
  }

  function focusOn(points: LonLat[]) {
    focus.value = { points }
  }

  return { mode, stream, online, draftRing, notice, focus, setMode, notify, focusOn }
})
