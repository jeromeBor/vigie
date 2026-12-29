import { formatCoordinate } from '#shared/geo'
import type { LonLat } from '#shared/geo'

export const formatTime = (ts: number) =>
  new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** 7.4 → 007° */
export const formatCourse = (course: number) => `${String(Math.round(course) % 360).padStart(3, '0')}°`

export const formatSpeed = (knots: number) => `${knots.toFixed(1)} kn`

/** Latitude first, as sailors write it; the data is longitude first. */
export const formatPosition = ([lon, lat]: LonLat) =>
  `${formatCoordinate(lat, 'lat')} ${formatCoordinate(lon, 'lon')}`
