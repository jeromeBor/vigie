import type { LonLat } from './geo.ts'
import type { Vessel, VesselType } from './schemas.ts'

/** Sea lanes, as open-water waypoints. A unit test checks that none of them crosses land. */
export const lanes: Record<string, LonLat[]> = {
  'Marseille – Ajaccio': [[5.25, 43.2], [6.2, 42.7], [8.45, 41.85]],
  'Marseille – Algiers': [[5.2, 43.1], [4.9, 41.5], [4.7, 39.2], [3.2, 36.95]],
  'Barcelona – Genoa': [[2.35, 41.35], [5.2, 42.3], [7.6, 43.2], [8.85, 44.25]],
  'Barcelona – Palma': [[2.3, 41.25], [2.2, 40.2], [2.35, 39.35]],
  'Valencia – Cagliari': [[-0.1, 39.4], [0.9, 38.4], [4.5, 38.5], [8.3, 38.6], [9.1, 38.75], [9.15, 39.1]],
  'Genoa – Tunis': [[8.8, 44.2], [9.7, 43.5], [9.6, 42.9], [9.9, 42.3], [9.95, 40.5], [10.0, 38.5], [10.6, 37.3]],
  'Toulon – Olbia': [[6.0, 42.95], [7.9, 41.6], [9.2, 41.32], [9.65, 41.35], [9.75, 41.0]],
  'Naples – Palermo': [[14.05, 40.65], [13.7, 39.6], [13.4, 38.3]],
  'Alicante – Oran': [[-0.35, 38.2], [-0.4, 37.0], [-0.65, 35.95]],
  'Gulf of Lion grounds': [[3.8, 43.2], [4.5, 42.8], [3.9, 42.5], [3.5, 42.9]],
}

const typeByIndex: VesselType[] = ['cargo', 'tanker', 'cargo', 'passenger', 'cargo', 'fishing']
const first = ['Bright', 'Silver', 'Northern', 'Quiet', 'Amber', 'Swift', 'Distant', 'Blue', 'Early', 'Steady', 'Golden', 'Windward', 'Coral']
const second = ['Petrel', 'Horizon', 'Meridian', 'Tern', 'Lantern', 'Compass', 'Heron', 'Current', 'Anchor', 'Harrier', 'Beacon']
const lengthRange: Record<VesselType, [number, number]> = {
  cargo: [120, 290],
  tanker: [140, 270],
  passenger: [130, 230],
  fishing: [14, 32],
}

/** Small seeded generator (mulberry32), so that the API and the simulator agree on the fleet. */
export function seededRandom(seed: number): () => number {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The same size always yields the same fictional vessels. */
export function createFleet(size: number): Vessel[] {
  const laneNames = Object.keys(lanes)
  const fishingLane = laneNames.at(-1)!
  const random = seededRandom(7)

  return Array.from({ length: size }, (_, i) => {
    const type = typeByIndex[i % typeByIndex.length]!
    const [min, max] = lengthRange[type]
    // 13 × 11 distinct pairs (coprime lists), then a number.
    const suffix = i >= first.length * second.length ? ` ${Math.floor(i / (first.length * second.length)) + 1}` : ''
    return {
      id: `v${String(i + 1).padStart(4, '0')}`,
      name: `${first[i % first.length]} ${second[i % second.length]}${suffix}`,
      type,
      callsign: `VG${String(1000 + i)}`,
      lengthM: Math.round(min + random() * (max - min)),
      route: type === 'fishing' ? fishingLane : laneNames[i % (laneNames.length - 1)]!,
    }
  })
}

export function fleetSizeFromEnv(value: string | undefined): number {
  const size = Number(value ?? 60)
  return Number.isInteger(size) && size >= 0 ? Math.min(size, 10_000) : 60
}
