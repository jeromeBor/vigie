import { readFileSync } from 'node:fs'
import type { Ring } from '../shared/geo.ts'

/** Outer rings of the basemap: lakes do not matter to a ship. */
export function loadLand(): Ring[] {
  const file = new URL('../public/map/land.json', import.meta.url)
  const land = JSON.parse(readFileSync(file, 'utf8')) as { geometry: { coordinates: Ring[][] } }
  return land.geometry.coordinates.map(rings => rings[0]!)
}
