import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { watch } from 'vue'
import { MAX_ALERTS, useAlertsStore } from '~/stores/alerts'
import { useFleetStore } from '~/stores/fleet'
import { useInterfaceStore } from '~/stores/interface'
import type { ZoneAlert } from '~/utils/zoneTransitions'
import { aState, square } from '../support/factories'

beforeEach(() => setActivePinia(createPinia()))

describe('fleet store', () => {
  it('returns each move with the position it started from', () => {
    const fleet = useFleetStore()
    const first = aState({ ts: 1 })
    const second = aState({ ts: 2, position: [5.1, 41] })
    expect(fleet.apply([first])).toEqual([{ previous: undefined, current: first }])
    expect(fleet.apply([second])).toEqual([{ previous: first, current: second }])
  })

  it('drops messages that arrive late or twice', () => {
    const fleet = useFleetStore()
    fleet.apply([aState({ ts: 5 })])
    expect(fleet.apply([aState({ ts: 4, position: [0, 0] }), aState({ ts: 5 })])).toEqual([])
    expect(fleet.states.get('v0001')!.position).toEqual([5, 41])
  })

  it('notifies once per batch, whatever its size', () => {
    const fleet = useFleetStore()
    const listener = vi.fn()
    watch(() => fleet.states, listener, { flush: 'sync' })
    fleet.apply(Array.from({ length: 500 }, (_, i) => aState({ id: `v${i}` })))
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('follows the selected ship and keeps a bounded trail', () => {
    const fleet = useFleetStore()
    fleet.select('v0001')
    expect(fleet.selected).toBeNull()
    for (let ts = 1; ts <= 200; ts++) fleet.apply([aState({ ts, position: [ts / 100, 41] })])
    expect(fleet.selected!.position).toEqual([2, 41])
    expect(fleet.lastUpdate).toBe(200)
    expect(fleet.trailOf('v0001')).toHaveLength(90)
    expect(fleet.trailOf('v0001').at(-1)).toEqual([2, 41])
  })
})

describe('interface store', () => {
  it('keeps the drawn ring in a form IndexedDB accepts', () => {
    const ui = useInterfaceStore()
    ui.draftRing = square
    expect(structuredClone(ui.draftRing)).toEqual(square)
  })
})

describe('alerts store', () => {
  const alert = (id: string): ZoneAlert => ({
    id, kind: 'entered', vesselId: 'v0001', zoneId: 'z', zoneName: 'Reserve', position: [5, 41], at: 1,
  })

  it('puts new alerts first and counts them', () => {
    const store = useAlertsStore()
    store.add([alert('a')])
    store.add([alert('b')])
    expect(store.alerts.map(({ id }) => id)).toEqual(['b', 'a'])
    expect(store.unread).toBe(2)
    store.markRead()
    expect(store.unread).toBe(0)
  })

  it('restores saved alerts after the live ones, without duplicates', () => {
    const store = useAlertsStore()
    store.add([alert('live')])
    store.restore([alert('live'), alert('old')])
    expect(store.alerts.map(({ id }) => id)).toEqual(['live', 'old'])
    expect(store.unread).toBe(1)
  })

  it('does not grow forever', () => {
    const store = useAlertsStore()
    store.add(Array.from({ length: MAX_ALERTS + 50 }, (_, i) => alert(String(i))))
    expect(store.alerts).toHaveLength(MAX_ALERTS)
  })
})
