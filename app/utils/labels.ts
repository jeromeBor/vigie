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
