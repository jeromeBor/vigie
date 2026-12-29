import { lanes, seededRandom } from './fleet.ts'
import { bearing, distanceNm, legCrossesRing, stepTowards } from './geo.ts'
import type { LonLat, Ring } from './geo.ts'
import { commandSchema } from './schemas.ts'
import type { CommandAck, Vessel, VesselCommand, VesselState, VesselType } from './schemas.ts'

const cruiseSpeed: Record<VesselType, number> = { cargo: 15, tanker: 12, passenger: 21, fishing: 7 }

interface Ship {
  id: string
  position: LonLat
  course: number
  cruiseKn: number
  /** Lane waypoints and the one we are heading to. Ships go back and forth. */
  lane: LonLat[]
  next: number
  direction: 1 | -1
  status: VesselState['status']
  destination: LonLat | null
  /** Points to sail back through after a diversion; every leg was already checked against land. */
  wayBack: LonLat[]
}

/** Moves the fleet and answers commands. Knows nothing about MQTT or clocks, so it is easy to test. */
export class Simulation {
  private readonly ships = new Map<string, Ship>()
  private readonly land: Ring[]

  constructor(fleet: Vessel[], land: Ring[]) {
    this.land = land
    const random = seededRandom(42)
    for (const vessel of fleet) this.ships.set(vessel.id, createShip(vessel, random))
  }

  tick(simulatedSeconds: number): void {
    for (const ship of this.ships.values()) this.advance(ship, simulatedSeconds)
  }

  states(ts: number): VesselState[] {
    return [...this.ships.values()].map(ship => ({
      id: ship.id,
      position: ship.position,
      course: Math.round(ship.course * 10) % 3600 / 10,
      speedKn: ship.status === 'holding' ? 0 : ship.cruiseKn,
      status: ship.status,
      destination: ship.destination,
      ts,
    }))
  }

  /** Returns null when the vessel is unknown: some other publisher may be responsible for it. */
  execute(vesselId: string, command: VesselCommand): CommandAck | null {
    const ship = this.ships.get(vesselId)
    if (!ship) return null
    const { requestId } = command

    if (command.type === 'resume') {
      if (ship.status === 'underway') return { requestId, accepted: false, reason: 'not-diverted' }
      ship.status = 'underway'
      ship.destination = null
      return { requestId, accepted: true }
    }

    if (this.land.some(ring => legCrossesRing(ship.position, command.destination, ring))) {
      return { requestId, accepted: false, reason: 'crosses-land' }
    }
    ship.wayBack.push(ship.position)
    ship.destination = command.destination
    ship.status = 'diverted'
    return { requestId, accepted: true }
  }

  private advance(ship: Ship, seconds: number): void {
    if (ship.status === 'holding') return
    let budget = (ship.cruiseKn * seconds) / 3600

    while (budget > 0) {
      const target = ship.destination ?? ship.wayBack.at(-1) ?? ship.lane[ship.next]!
      const distance = distanceNm(ship.position, target)
      if (distance > 0) ship.course = bearing(ship.position, target)
      ship.position = stepTowards(ship.position, target, budget)
      if (budget < distance) return

      budget -= distance
      if (ship.destination) {
        ship.status = 'holding'
        ship.destination = null
        return
      }
      if (ship.wayBack.length > 0) ship.wayBack.pop()
      else turnToNextWaypoint(ship)
    }
  }
}

/** Parses and runs a raw command message. Null when there is nobody to answer. */
export function answerCommand(simulation: Simulation, vesselId: string, raw: string): CommandAck | null {
  let json: unknown
  try {
    json = JSON.parse(raw)
  }
  catch {
    return null
  }
  const command = commandSchema.safeParse(json)
  if (command.success) return simulation.execute(vesselId, command.data)
  const requestId = (json as { requestId?: unknown } | null)?.requestId
  return typeof requestId === 'string' ? { requestId, accepted: false, reason: 'invalid-command' } : null
}

function turnToNextWaypoint(ship: Ship): void {
  const following = ship.next + ship.direction
  if (following < 0 || following >= ship.lane.length) ship.direction = ship.direction === 1 ? -1 : 1
  ship.next += ship.direction
}

function createShip(vessel: Vessel, random: () => number): Ship {
  const lane = lanes[vessel.route]!
  const leg = Math.floor(random() * (lane.length - 1))
  const outbound = random() < 0.5
  const [from, to] = [lane[leg]!, lane[leg + 1]!]
  const progress = random()
  return {
    id: vessel.id,
    position: [from[0] + (to[0] - from[0]) * progress, from[1] + (to[1] - from[1]) * progress],
    course: 0,
    cruiseKn: Math.round((cruiseSpeed[vessel.type] + random() * 4 - 2) * 10) / 10,
    lane,
    next: outbound ? leg + 1 : leg,
    direction: outbound ? 1 : -1,
    status: 'underway',
    destination: null,
    wayBack: [],
  }
}
