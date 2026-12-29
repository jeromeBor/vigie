import { onScopeDispose, watch } from 'vue'
import type { Ref } from 'vue'
import type { VesselState, Zone } from '#shared/schemas'
import { createFleetStream } from '~/services/fleetStream'
import type { FleetStream } from '~/services/fleetStream'
import type { OfflineDb } from '~/services/offlineDb'
import { MAX_ALERTS, useAlertsStore } from '~/stores/alerts'
import { useFleetStore } from '~/stores/fleet'
import { useInterfaceStore } from '~/stores/interface'
import { zoneTransitions } from '~/utils/zoneTransitions'

const SAVE_EVERY_MS = 5000

/** Wires the MQTT stream to the stores, and the stores to IndexedDB. Call it once, from the page. */
export function useLiveFleet(zones: Ref<Zone[]>): Pick<FleetStream, 'send'> {
  const { connect } = useBackend()
  const db = useNuxtApp().$offlineDb as OfflineDb | null
  const fleet = useFleetStore()
  const alerts = useAlertsStore()
  const ui = useInterfaceStore()

  const unsaved = new Map<string, VesselState>()

  function receive(states: VesselState[]) {
    const moves = fleet.apply(states)
    for (const { current } of moves) unsaved.set(current.id, current)

    const raised = zoneTransitions(moves, zones.value)
    alerts.add(raised)
    if (raised.length > 0) void db?.saveAlerts(raised, MAX_ALERTS).catch(ignoreStorageError)
  }

  function save() {
    if (unsaved.size === 0) return
    const states = [...unsaved.values()]
    unsaved.clear()
    void db?.saveVessels(states).catch(ignoreStorageError)
  }

  // Last known positions first, so there is something to look at even without a network.
  void db?.loadVessels().then(states => fleet.apply(states)).catch(ignoreStorageError)
  void db?.loadAlerts().then(alerts.restore).catch(ignoreStorageError)

  const stream = createFleetStream({
    client: connect(),
    onStates: receive,
    onStatus: status => ui.stream = status,
  })

  const saveTimer = setInterval(save, SAVE_EVERY_MS)
  const saveWhenHidden = () => {
    if (document.visibilityState === 'hidden') save()
  }
  document.addEventListener('visibilitychange', saveWhenHidden)

  // Do not wait for the next retry when the network is back.
  watch(() => ui.online, online => online && stream.reconnect())

  onScopeDispose(() => {
    clearInterval(saveTimer)
    document.removeEventListener('visibilitychange', saveWhenHidden)
    save()
    stream.close()
  })

  return { send: stream.send }
}

/** Storage can be full or blocked (private browsing). The live view must go on without it. */
function ignoreStorageError(error: unknown) {
  console.warn('Offline storage unavailable', error)
}
