import type { CommandAck, VesselState, VesselType } from '#shared/schemas'

export const typeLabels: Record<VesselType, string> = {
  cargo: 'Cargo',
  tanker: 'Tanker',
  passenger: 'Passenger',
  fishing: 'Fishing',
}

export const statusLabels: Record<VesselState['status'], string> = {
  underway: 'On its route',
  diverted: 'Diverted',
  holding: 'Holding position',
}

export const refusalLabels: Record<NonNullable<CommandAck['reason']>, string> = {
  'crosses-land': 'That course crosses land. Pick a point the ship can reach in a straight line.',
  'not-diverted': 'This ship is already on its route.',
  'invalid-command': 'The ship did not understand the order.',
}

export const formatTime = (ts: number) =>
  new Date(ts).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

export const formatCourse = (course: number) => `${String(Math.round(course) % 360).padStart(3, '0')}°`
