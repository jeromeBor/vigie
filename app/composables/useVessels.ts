import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { createVesselModel } from '~/models/vessel'

/** The registry (names, types, sizes) barely changes: REST and a long cache. Positions come over MQTT. */
export function useVessels() {
  const model = createVesselModel(useBackend().request)
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['vessels'],
    queryFn: model.list,
    staleTime: 60 * 60 * 1000,
  })

  const vessels = computed(() => data.value ?? [])
  const byId = computed(() => new Map(vessels.value.map(vessel => [vessel.id, vessel])))

  return { vessels, byId, isPending, isError, refetch }
}
