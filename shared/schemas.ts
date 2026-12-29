import { z } from 'zod'

/**
 * Contracts shared by the browser, the API and the simulator.
 * Everything that comes off the network is parsed with these before being used.
 */

const lonLat = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)])

export const vesselTypes = ['cargo', 'tanker', 'passenger', 'fishing'] as const

export const vesselSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(vesselTypes),
  callsign: z.string(),
  lengthM: z.number(),
  route: z.string(),
})

export const vesselStateSchema = z.object({
  id: z.string().min(1),
  position: lonLat,
  course: z.number().min(0).lt(360),
  speedKn: z.number().min(0),
  status: z.enum(['underway', 'diverted', 'holding']),
  destination: lonLat.nullable(),
  /** Emission time, epoch in milliseconds. */
  ts: z.number().int().positive(),
})

export const commandSchema = z.discriminatedUnion('type', [
  z.object({ requestId: z.string().min(1), type: z.literal('divert'), destination: lonLat }),
  z.object({ requestId: z.string().min(1), type: z.literal('resume') }),
])

export const ackSchema = z.object({
  requestId: z.string(),
  accepted: z.boolean(),
  reason: z.enum(['crosses-land', 'not-diverted', 'invalid-command']).optional(),
})

export const zoneSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(60),
  /** Open ring: the last point is not a repeat of the first. */
  ring: z.array(lonLat).min(3).max(200),
  createdAt: z.number().int().positive(),
})

export type VesselType = (typeof vesselTypes)[number]
export type Vessel = z.infer<typeof vesselSchema>
export type VesselState = z.infer<typeof vesselStateSchema>
export type VesselCommand = z.infer<typeof commandSchema>
export type CommandAck = z.infer<typeof ackSchema>
export type Zone = z.infer<typeof zoneSchema>
