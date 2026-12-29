import { openDB } from 'idb'
import type { DBSchema, IDBPDatabase } from 'idb'
import type { PersistedClient, Persister } from '@tanstack/query-persist-client-core'
import type { VesselState } from '#shared/schemas'
import type { ZoneAlert } from '~/utils/zoneTransitions'

interface VigieDb extends DBSchema {
  /** Last known state of each vessel. */
  vessels: { key: string, value: VesselState }
  alerts: { key: string, value: ZoneAlert, indexes: { 'by-date': number } }
  /** TanStack Query cache, including the zone changes waiting for a connection. */
  queries: { key: string, value: PersistedClient }
}

const QUERY_KEY = 'client'

export async function openOfflineDb(name = 'vigie') {
  const db: IDBPDatabase<VigieDb> = await openDB<VigieDb>(name, 1, {
    upgrade(db) {
      db.createObjectStore('vessels', { keyPath: 'id' })
      db.createObjectStore('alerts', { keyPath: 'id' }).createIndex('by-date', 'at')
      db.createObjectStore('queries')
    },
  })

  const queryPersister: Persister = {
    persistClient: async (client) => {
      // TanStack Query discards this promise: a failure would otherwise go unnoticed.
      await db.put('queries', client, QUERY_KEY).catch(error => console.error('Could not save offline changes', error))
    },
    restoreClient: () => db.get('queries', QUERY_KEY),
    removeClient: () => db.delete('queries', QUERY_KEY),
  }

  return {
    queryPersister,

    loadVessels: () => db.getAll('vessels'),
    async saveVessels(states: VesselState[]) {
      const tx = db.transaction('vessels', 'readwrite')
      await Promise.all([...states.map(state => tx.store.put(state)), tx.done])
    },

    /** Newest first. */
    loadAlerts: async () => (await db.getAllFromIndex('alerts', 'by-date')).reverse(),
    async saveAlerts(alerts: ZoneAlert[], keep: number) {
      const tx = db.transaction('alerts', 'readwrite')
      await Promise.all(alerts.map(alert => tx.store.put(alert)))
      let excess = (await tx.store.count()) - keep
      let cursor = await tx.store.index('by-date').openCursor()
      while (cursor && excess-- > 0) {
        await cursor.delete()
        cursor = await cursor.continue()
      }
      await tx.done
    },
    clearAlerts: () => db.clear('alerts'),

    close: () => db.close(),
  }
}

export type OfflineDb = Awaited<ReturnType<typeof openOfflineDb>>
