import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

/** The registry (names, types, sizes) barely changes: REST and a long cache. Positions come over MQTT. */
export function useVessels() {
  const { api } = useBackend()
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['vessels'],
    queryFn: api.listVessels,
    staleTime: 60 * 60 * 1000,
  })

  const vessels = computed(() => data.value ?? [])
  const byId = computed(() => new Map(vessels.value.map(vessel => [vessel.id, vessel])))

  return { vessels, byId, isPending, isError, refetch }
}
