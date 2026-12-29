import { fromLonLat, toLonLat } from 'ol/proj'
import type { LonLat } from '#shared/geo'

/** Between our longitudes and latitudes and the metres OpenLayers draws in. */
export const projectAll = (points: LonLat[]) => points.map(point => fromLonLat(point))
export const unproject = (coordinate: number[]) => toLonLat(coordinate) as LonLat
