import type { VesselType } from '../../shared/schemas'

export interface ChartPalette {
  sea: string
  shoal: string
  land: string
  coast: string
  grid: string
  ink: string
  halo: string
  /** Charts print everything added over the survey in magenta: zones, routes, notes. */
  annotation: string
  annotationFill: string
  vessels: Record<VesselType, string>
}

/** Borrowed from paper charts: buff land, pale shoals, magenta annotations. */
export const dayPalette: ChartPalette = {
  sea: '#f4f9f9',
  shoal: '#b9dbe6',
  land: '#efdca0',
  coast: '#6d6033',
  grid: 'rgba(29, 43, 58, 0.14)',
  ink: '#1d2b3a',
  halo: '#f4f9f9',
  annotation: '#a3195b',
  annotationFill: 'rgba(163, 25, 91, 0.10)',
  vessels: { cargo: '#1f5c8f', tanker: '#b0431f', passenger: '#5a3a9a', fishing: '#256b43' },
}

/** Electronic charts switch to a dimmed palette at night to protect the watch's eyesight. */
export const nightPalette: ChartPalette = {
  sea: '#0f1c26',
  shoal: '#1b3b4a',
  land: '#3d3722',
  coast: '#7c7048',
  grid: 'rgba(201, 211, 209, 0.12)',
  ink: '#d3dcda',
  halo: '#0f1c26',
  annotation: '#ee7fb0',
  annotationFill: 'rgba(238, 127, 176, 0.14)',
  vessels: { cargo: '#74b4e8', tanker: '#f08a62', passenger: '#b79bf0', fishing: '#74c795' },
}
