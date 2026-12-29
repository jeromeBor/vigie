import { openDB } from 'idb'
import type { DBSchema } from 'idb'
import { createFleet } from '#shared/fleet'
import { zoneSchema } from '#shared/schemas'
import type { Zone } from '#shared/schemas'
import type { ApiRequest } from '~/models/request'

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

/** Where the demo server keeps its zones. */
interface ZoneStorage {
  list(): Promise<Zone[]>
  put(zone: Zone): Promise<unknown>
  remove(id: string): Promise<unknown>
}

/** Plays the server in the online demo. Its database is separate from the app's own offline data. */
export async function createDemoApi(name = 'vigie-demo-server'): Promise<ApiRequest> {
  const db = await openDB<ServerDb>(name, 1, {
    upgrade(database) {
      const store = database.createObjectStore('zones', { keyPath: 'id' })
      for (const zone of sampleZones) void store.put(zone)
    },
  })
  return serve({
    list: () => db.getAll('zones'),
    put: zone => db.put('zones', zone),
    remove: id => db.delete('zones', id),
  })
}

/** Private browsing can block IndexedDB: zones then last as long as the tab. */
export function createDemoApiWithoutStorage(): ApiRequest {
  const zones = new Map<string, Zone>()
  return serve({
    list: async () => [...zones.values()],
    put: async zone => zones.set(zone.id, zone),
    remove: async id => zones.delete(id),
  })
}

/** The same routes as server/api, so that the models cannot tell the difference. */
function serve(zones: ZoneStorage): ApiRequest {
  return async (path, options) => {
    const method = options?.method ?? 'GET'
    if (method === 'GET' && path === '/api/vessels') return createFleet(DEMO_FLEET_SIZE)
    if (method === 'GET' && path === '/api/zones') {
      return (await zones.list()).sort((a, b) => a.createdAt - b.createdAt)
    }
    const zoneId = /^\/api\/zones\/([^/]+)$/.exec(path)?.[1]
    if (zoneId && method === 'PUT') {
      const zone = zoneSchema.safeParse(options?.body)
      if (!zone.success || zone.data.id !== zoneId) throw refusal(400, 'Invalid zone')
      return zones.put(zone.data)
    }
    if (zoneId && method === 'DELETE') return zones.remove(zoneId)
    throw refusal(404, `No such route: ${method} ${path}`)
  }
}

const refusal = (statusCode: number, message: string) => Object.assign(new Error(message), { statusCode })
