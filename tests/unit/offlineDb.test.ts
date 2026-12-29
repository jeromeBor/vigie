import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openOfflineDb } from '~/services/offlineDb'
import type { OfflineDb } from '~/services/offlineDb'
import type { ZoneAlert } from '~/utils/zoneTransitions'
import { aState } from '../support/factories'

let db: OfflineDb
let count = 0

beforeEach(async () => {
  db = await openOfflineDb(`test-${count++}`)
})
afterEach(() => db.close())

const alertAt = (at: number): ZoneAlert => ({
  id: `a${at}`, kind: 'left', vesselId: 'v0001', zoneId: 'z', zoneName: 'Reserve', position: [5, 41], at,
})

describe('offline database', () => {
  it('keeps one state per vessel: the last one', async () => {
    await db.saveVessels([aState({ ts: 1 }), aState({ id: 'v0002' })])
    await db.saveVessels([aState({ ts: 2 })])
    const saved = await db.loadVessels()
    expect(saved).toHaveLength(2)
    expect(saved.find(({ id }) => id === 'v0001')!.ts).toBe(2)
  })

  it('returns alerts newest first and discards the oldest', async () => {
    await db.saveAlerts([1, 3, 2, 5, 4].map(alertAt), 3)
    expect((await db.loadAlerts()).map(({ at }) => at)).toEqual([5, 4, 3])
  })

  it('forgets cleared alerts', async () => {
    await db.saveAlerts([alertAt(1)], 10)
    await db.clearAlerts()
    expect(await db.loadAlerts()).toEqual([])
  })
})
