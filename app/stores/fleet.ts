import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { LonLat } from '#shared/geo'
import type { VesselState } from '#shared/schemas'
import type { VesselMove } from '~/utils/zoneTransitions'

const TRAIL_LENGTH = 90

export const useFleetStore = defineStore('fleet', () => {
  /**
   * Shallow, and replaced once per batch: making thousands of positions deeply reactive
   * costs far more than copying a map, and a new map is what watchers and props can see.
   */
  const states = shallowRef<ReadonlyMap<string, VesselState>>(new Map())
  const trails = new Map<string, LonLat[]>()
  const selectedId = ref<string | null>(null)

  const selected = computed(() => selectedId.value ? states.value.get(selectedId.value) ?? null : null)
  const lastUpdate = computed(() => {
    let latest = 0
    for (const { ts } of states.value.values()) latest = Math.max(latest, ts)
    return latest || null
  })

  /** Applies a batch and returns what actually moved. Late messages are dropped. */
  function apply(batch: VesselState[]): VesselMove[] {
    const moves: VesselMove[] = []
    const next = new Map(states.value)
    for (const current of batch) {
      const previous = next.get(current.id)
      if (previous && previous.ts >= current.ts) continue
      next.set(current.id, current)
      extendTrail(current)
      moves.push({ previous, current })
    }
    if (moves.length > 0) states.value = next
    return moves
  }

  function extendTrail({ id, position }: VesselState) {
    const trail = trails.get(id)
    if (!trail) {
      trails.set(id, [position])
      return
    }
    trail.push(position)
    if (trail.length > TRAIL_LENGTH) trail.shift()
  }

  const trailOf = (id: string): LonLat[] => trails.get(id) ?? []

  function select(id: string | null) {
    selectedId.value = id
  }

  return { states, selectedId, selected, lastUpdate, apply, trailOf, select }
})
