import type { Ring } from '#shared/geo'
import type { Vessel, VesselState, Zone } from '#shared/schemas'

export const aVessel = (overrides: Partial<Vessel> = {}): Vessel => ({
  id: 'v0001',
  name: 'Quiet Heron',
  type: 'cargo',
  callsign: 'VG1000',
  lengthM: 180,
  route: 'Barcelona – Palma',
  ...overrides,
})

export const aState = (overrides: Partial<VesselState> = {}): VesselState => ({
  id: 'v0001',
  position: [5, 41],
  course: 90,
  speedKn: 14,
  status: 'underway',
  destination: null,
  ts: 1000,
  ...overrides,
})

export const square: Ring = [[4, 40], [6, 40], [6, 42], [4, 42]]

export const aZone = (overrides: Partial<Zone> = {}): Zone => ({
  id: 'b7a1c9d2-3c4e-4f5a-8b6c-7d8e9f0a1b2c',
  name: 'Reserve',
  ring: square,
  createdAt: 1,
  ...overrides,
})
