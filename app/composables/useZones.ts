import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/vue-query'
import type { QueryClient } from '@tanstack/vue-query'
import { computed } from 'vue'
import type { LonLat } from '#shared/geo'
import type { FleetApi } from '~/services/backend'
import { applyPendingChanges } from '~/utils/pendingZones'
import type { ZoneChange } from '~/utils/pendingZones'

const zonesKey = ['zones']
const changeKey = ['zones', 'change']

/** The server answered and said no. Anything else is a connection problem, worth retrying. */
export function wasRefused(error: unknown): boolean {
  const status = (error as { statusCode?: number } | null)?.statusCode
  return status !== undefined && status >= 400 && status < 500
}

/**
 * Registered on the client rather than inside a component: after a reload, a change
 * restored from IndexedDB has lost its functions and finds them again through its key.
 */
export function registerZoneChanges(
  client: QueryClient,
  api: FleetApi,
  onRefused: (change: ZoneChange) => void,
) {
  client.setMutationDefaults(changeKey, {
    mutationFn: (change: ZoneChange) =>
      change.type === 'save' ? api.saveZone(change.zone) : api.deleteZone(change.id),
    // One at a time, in order: a zone must not be deleted before it is created.
    scope: { id: 'zones' },
    retry: (_, error) => !wasRefused(error),
    retryDelay: attempt => Math.min(1000 * 2 ** attempt, 30_000),
    onError: (_, change: ZoneChange) => onRefused(change),
    // Awaited, so the change stays pending (and displayed) until the list includes it.
    onSettled: () => client.invalidateQueries({ queryKey: zonesKey }),
  })
}

export function useZones() {
  const client = useQueryClient()
  const { api } = useBackend()

  const query = useQuery({
    queryKey: zonesKey,
    queryFn: api.listZones,
  }, client)

  const pendingChanges = useMutationState<ZoneChange>({
    filters: { mutationKey: changeKey, status: 'pending' },
    select: mutation => mutation.state.variables as ZoneChange,
  }, client)

  const { mutate } = useMutation<unknown, Error, ZoneChange>({ mutationKey: changeKey }, client)

  const zones = computed(() => applyPendingChanges(query.data.value ?? [], pendingChanges.value))
  const waitingCount = computed(() => pendingChanges.value.length)

  function createZone(name: string, ring: LonLat[]) {
    mutate({ type: 'save', zone: { id: crypto.randomUUID(), name: name.trim(), ring, createdAt: Date.now() } })
  }

  function deleteZone(id: string) {
    mutate({ type: 'delete', id })
  }

  return { zones, waitingCount, createZone, deleteZone }
}
