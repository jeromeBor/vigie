/** Pure geographic helpers, shared by the front end and the simulator. */

export type LonLat = [lon: number, lat: number]
export type Ring = LonLat[]

const EARTH_RADIUS_NM = 3440.065
const rad = (deg: number) => (deg * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI

/** Great-circle distance, in nautical miles. */
export function distanceNm([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const dLat = rad(lat2 - lat1)
  const dLon = rad(lon2 - lon1)
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_NM * Math.asin(Math.min(1, Math.sqrt(a)))
}

/** Initial bearing from one point to another, in degrees within [0, 360). */
export function bearing([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const dLon = rad(lon2 - lon1)
  const y = Math.sin(dLon) * Math.cos(rad(lat2))
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2))
    - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(dLon)
  return (deg(Math.atan2(y, x)) + 360) % 360
}

/** Moves towards `to` by `nm`, without overshooting. Linear: fine for the short steps used here. */
export function stepTowards(from: LonLat, to: LonLat, nm: number): LonLat {
  const total = distanceNm(from, to)
  if (total === 0 || nm >= total) return [...to]
  const t = nm / total
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
}

/** Ray casting. Accepts open or closed rings. */
export function isInsideRing([x, y]: LonLat, ring: Ring): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!
    const [xj, yj] = ring[j]!
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

function side(a: LonLat, b: LonLat, c: LonLat): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}

function segmentsCross(a: LonLat, b: LonLat, c: LonLat, d: LonLat): boolean {
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}

/** True when the leg touches the ring: either end inside it, or any edge crossed. */
export function legCrossesRing(a: LonLat, b: LonLat, ring: Ring): boolean {
  if (isInsideRing(a, ring) || isInsideRing(b, ring)) return true
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    if (segmentsCross(a, b, ring[j]!, ring[i]!)) return true
  }
  return false
}

/** 41.5 → 41°30.0′N, the way a chart writes it. */
export function formatCoordinate(value: number, axis: 'lat' | 'lon'): string {
  const hemisphere = axis === 'lat' ? (value < 0 ? 'S' : 'N') : value < 0 ? 'W' : 'E'
  // Work in tenths of a minute so that 59.96′ carries over to the next degree.
  const tenths = Math.round(Math.abs(value) * 600)
  const degrees = Math.floor(tenths / 600)
  const minutes = ((tenths % 600) / 10).toFixed(1).padStart(4, '0')
  return `${String(degrees).padStart(axis === 'lat' ? 2 : 3, '0')}°${minutes}′${hemisphere}`
}
