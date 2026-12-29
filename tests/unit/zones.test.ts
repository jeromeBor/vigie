import { describe, expect, it } from 'vitest'
import { applyPendingChanges } from '~/utils/pendingZones'
import { zoneTransitions } from '~/utils/zoneTransitions'
import { aState, aZone } from '../support/factories'

describe('zoneTransitions', () => {
  const outside = aState({ ts: 1, position: [3, 41] })
  const inside = aState({ ts: 2, position: [5, 41] })

  it('reports a ship entering', () => {
    expect(zoneTransitions([{ previous: outside, current: inside }], [aZone()]))
      .toMatchObject([{ kind: 'entered', vesselId: 'v0001', zoneName: 'Reserve', at: 2 }])
  })

  it('reports a ship leaving', () => {
    expect(zoneTransitions([{ previous: inside, current: outside }], [aZone()])).toMatchObject([{ kind: 'left' }])
  })

  it('says nothing about a ship already inside, or seen for the first time', () => {
    const moves = [{ previous: inside, current: { ...inside, ts: 3 } }, { previous: undefined, current: inside }]
    expect(zoneTransitions(moves, [aZone()])).toEqual([])
  })
})

describe('applyPendingChanges', () => {
  it('shows an unsent zone as pending', () => {
    expect(applyPendingChanges([], [{ type: 'save', zone: aZone() }])).toEqual([{ ...aZone(), pending: true }])
  })

  it('does not show a zone twice while the server confirms it', () => {
    expect(applyPendingChanges([aZone()], [{ type: 'save', zone: aZone() }])).toHaveLength(1)
  })

  it('replays changes in order', () => {
    const zone = aZone()
    expect(applyPendingChanges([], [{ type: 'save', zone }, { type: 'delete', id: zone.id }])).toEqual([])
  })

  it('leaves confirmed zones alone', () => {
    expect(applyPendingChanges([aZone()], [])).toEqual([{ ...aZone(), pending: false }])
  })
})
