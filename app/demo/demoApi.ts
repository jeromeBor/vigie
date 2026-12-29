import { openDB } from 'idb'
import type { DBSchema } from 'idb'
import { createFleet } from '#shared/fleet'
import type { Zone } from '#shared/schemas'
import type { FleetApi } from '~/services/backend'

export const DEMO_FLEET_SIZE = 60

/** So that alerts come in without having to draw anything first. */
const sampleZones: Zone[] = [
  {
    id: '3f0d2c7e-5a41-4c1b-9d57-0c4e8a6b1f01',
    name: 'Marseille approach',
    ring: [[4.4, 43.2], [6.1, 43.05], [5.7, 42.6], [4.7, 42.5]],
    createdAt: 1,
  },
  {
    id: '3f0d2c7e-5a41-4c1b-9d57-0c4e8a6b1f02',
    name: 'Balearic channel',
    ring: [[1.6, 41.0], [3.1, 41.2], [3.2, 40.4], [1.8, 40.3]],
    createdAt: 2,
  },
]

interface ServerDb extends DBSchema {
  zones: { key: string, value: Zone }
}

/** Plays the server in the online demo. Its database is separate from the app's own offline data. */
export async function createDemoApi(name = 'vigie-demo-server'): Promise<FleetApi> {
  const db = await openDB<ServerDb>(name, 1, {
    upgrade(database) {
      const store = database.createObjectStore('zones', { keyPath: 'id' })
      for (const zone of sampleZones) void store.put(zone)
    },
  })

  return {
    listVessels: async () => createFleet(DEMO_FLEET_SIZE),
    listZones: async () => (await db.getAll('zones')).sort((a, b) => a.createdAt - b.createdAt),
    saveZone: zone => db.put('zones', zone),
    deleteZone: id => db.delete('zones', id),
  }
}
