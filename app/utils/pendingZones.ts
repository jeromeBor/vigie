import type { Zone } from '#shared/schemas'

export type ZoneChange = { type: 'save', zone: Zone } | { type: 'delete', id: string }
export type DisplayedZone = Zone & { pending: boolean }

/**
 * What the user should see: the server's zones with unsent changes replayed on top.
 * Deriving this, instead of writing optimistic values into the query cache, leaves
 * nothing to roll back when a change is refused.
 */
export function applyPendingChanges(zones: Zone[], changes: ZoneChange[]): DisplayedZone[] {
  const result = new Map<string, DisplayedZone>(zones.map(zone => [zone.id, { ...zone, pending: false }]))
  for (const change of changes) {
    if (change.type === 'save') result.set(change.zone.id, { ...change.zone, pending: true })
    else result.delete(change.id)
  }
  return [...result.values()]
}
