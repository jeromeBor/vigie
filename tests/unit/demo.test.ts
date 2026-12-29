import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFleet } from '#shared/fleet'
import type { VesselState } from '#shared/schemas'
import { Simulation } from '#shared/simulation'
import { createDemoApi } from '~/demo/demoApi'
import { DemoBroker } from '~/demo/demoBroker'
import { createFleetStream } from '~/services/fleetStream'
import { aZone } from '../support/factories'

describe('demo API', () => {
  it('starts with sample zones, and remembers changes', async () => {
    const api = await createDemoApi('demo-test')
    const [sample, other] = await api.listZones()
    await api.deleteZone(sample!.id)
    await api.saveZone(aZone({ createdAt: 10 }))

    const reopened = await createDemoApi('demo-test')
    expect((await reopened.listZones()).map(({ id }) => id)).toEqual([other!.id, aZone().id])
  })
})

describe('demo broker', () => {
  const onStates = vi.fn<(states: VesselState[]) => void>()
  const onStatus = vi.fn()
  const setOnline = (online: boolean) => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)
    window.dispatchEvent(new Event(online ? 'online' : 'offline'))
  }
  let stream: ReturnType<typeof createFleetStream>

  beforeEach(async () => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    setOnline(true)
    const client = new DemoBroker(Promise.resolve(new Simulation(createFleet(3), [])))
    stream = createFleetStream({ client, onStates, onStatus, schedule: flush => queueMicrotask(flush) })
    await vi.advanceTimersByTimeAsync(0)
  })
  afterEach(() => {
    stream.close()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('feeds the real stream, one batch per tick', async () => {
    expect(onStatus).toHaveBeenLastCalledWith('live')
    onStates.mockClear()
    await vi.advanceTimersByTimeAsync(3000)
    expect(onStates).toHaveBeenCalledTimes(3)
    expect(onStates.mock.lastCall![0]).toHaveLength(3)
  })

  it('answers orders', async () => {
    await expect(stream.send('v0001', { type: 'divert', destination: [5, 41] })).resolves.toMatchObject({ accepted: true })
    await expect(stream.send('v0002', { type: 'resume' })).resolves.toMatchObject({ accepted: false })
  })

  it('goes silent offline and comes back', async () => {
    setOnline(false)
    expect(onStatus).toHaveBeenLastCalledWith('disconnected')
    onStates.mockClear()
    await vi.advanceTimersByTimeAsync(3000)
    expect(onStates).not.toHaveBeenCalled()

    setOnline(true)
    stream.reconnect()
    await vi.advanceTimersByTimeAsync(1000)
    expect(onStatus).toHaveBeenLastCalledWith('live')
    expect(onStates).toHaveBeenCalled()
  })
})
