import { isInsideRing } from '#shared/geo'
import type { LonLat } from '#shared/geo'
import type { VesselState, Zone } from '#shared/schemas'

export interface ZoneAlert {
  id: string
  kind: 'entered' | 'left'
  vesselId: string
  zoneId: string
  /** Copied, so that the alert still reads well once the zone is deleted. */
  zoneName: string
  position: LonLat
  at: number
}

export interface VesselMove {
  previous: VesselState | undefined
  current: VesselState
}

/**
 * Compares two consecutive positions rather than remembering who is inside what:
 * drawing a zone around a vessel raises nothing, only crossing the boundary does.
 */
export function zoneTransitions(moves: VesselMove[], zones: Zone[]): ZoneAlert[] {
  const alerts: ZoneAlert[] = []
  for (const { previous, current } of moves) {
    if (!previous) continue
    for (const zone of zones) {
      const wasInside = isInsideRing(previous.position, zone.ring)
      const isInside = isInsideRing(current.position, zone.ring)
      if (wasInside === isInside) continue
      alerts.push({
        id: `${zone.id}:${current.id}:${current.ts}`,
        kind: isInside ? 'entered' : 'left',
        vesselId: current.id,
        zoneId: zone.id,
        zoneName: zone.name,
        position: current.position,
        at: current.ts,
      })
    }
  }
  return alerts
}
