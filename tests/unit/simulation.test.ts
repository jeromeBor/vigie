// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { createFleet, lanes } from '#shared/fleet'
import { distanceNm, legCrossesRing } from '#shared/geo'
import type { Ring } from '#shared/geo'
import { vesselSchema, vesselStateSchema } from '#shared/schemas'
import { loadLand } from '../../simulator/land'
import { answerCommand, Simulation } from '#shared/simulation'
import { aVessel } from '../support/factories'

const HOUR = 3600
const island: Ring = [[2.6, 39.9], [3.2, 39.9], [3.2, 40.5], [2.6, 40.5]]

describe('fleet', () => {
  it('is the same every time, so the API and the simulator agree', () => {
    expect(createFleet(60)).toEqual(createFleet(60))
  })

  it('has unique ids and names, even when large', () => {
    const fleet = createFleet(1000)
    expect(new Set(fleet.map(v => v.id)).size).toBe(1000)
    expect(new Set(fleet.map(v => v.name)).size).toBe(1000)
    expect(() => fleet.forEach(v => vesselSchema.parse(v))).not.toThrow()
  })
})

describe('sea lanes', () => {
  const land = loadLand()

  it.each(Object.entries(lanes))('%s stays at sea', (_, lane) => {
    for (let i = 1; i < lane.length; i++) {
      expect(land.some(ring => legCrossesRing(lane[i - 1]!, lane[i]!, ring))).toBe(false)
    }
  })
})

describe('Simulation', () => {
  let simulation: Simulation
  const state = () => simulation.states(1)[0]!

  beforeEach(() => {
    simulation = new Simulation([aVessel()], [island])
  })

  it('moves a ship at its own speed', () => {
    const before = state()
    simulation.tick(HOUR / 10)
    expect(distanceNm(before.position, state().position)).toBeCloseTo(before.speedKn / 10, 1)
  })

  it('publishes states that match the contract, for days on end', () => {
    simulation = new Simulation(createFleet(60), [])
    for (let i = 0; i < 200; i++) {
      simulation.tick(HOUR)
      for (const published of simulation.states(1)) vesselStateSchema.parse(published)
    }
  })

  it('diverts, then holds position on arrival', () => {
    const destination = [2.0, 39.5] as [number, number]
    expect(simulation.execute('v0001', { requestId: 'r1', type: 'divert', destination }))
      .toEqual({ requestId: 'r1', accepted: true })
    expect(state()).toMatchObject({ status: 'diverted', destination })

    simulation.tick(48 * HOUR)
    expect(state()).toMatchObject({ status: 'holding', destination: null, speedKn: 0, position: destination })
  })

  it('refuses a course across land and stays on its route', () => {
    expect(simulation.execute('v0001', { requestId: 'r1', type: 'divert', destination: [2.9, 40.2] }))
      .toEqual({ requestId: 'r1', accepted: false, reason: 'crosses-land' })
    expect(state().status).toBe('underway')
  })

  it('sails back to where it left its route before resuming it', () => {
    const departure = state().position
    simulation.execute('v0001', { requestId: 'r1', type: 'divert', destination: [2.0, 39.5] })
    simulation.tick(48 * HOUR)
    const backNm = distanceNm(state().position, departure)

    simulation.execute('v0001', { requestId: 'r2', type: 'resume' })
    const { speedKn } = state()
    simulation.tick((backNm / speedKn) * HOUR)

    expect(distanceNm(state().position, departure)).toBeLessThan(0.5)
    expect(state().status).toBe('underway')
  })

  it('refuses to resume a route it never left', () => {
    expect(simulation.execute('v0001', { requestId: 'r1', type: 'resume' }))
      .toMatchObject({ accepted: false, reason: 'not-diverted' })
  })

  it('answers a malformed order instead of leaving the sender waiting', () => {
    expect(answerCommand(simulation, 'v0001', '{"requestId":"r1","type":"sink"}'))
      .toEqual({ requestId: 'r1', accepted: false, reason: 'invalid-command' })
    expect(answerCommand(simulation, 'v0001', '{nope')).toBeNull()
  })

  it('stays silent about vessels it does not know', () => {
    expect(simulation.execute('v9999', { requestId: 'r1', type: 'resume' })).toBeNull()
  })
})
