import { z } from 'zod'
import { zoneSchema } from '#shared/schemas'
import type { Zone } from '#shared/schemas'
import type { ApiRequest } from './request'

const zoneList = z.array(zoneSchema)

/** Watched zones. The client picks the ids, so saving the same zone twice is harmless. */
export const createZoneModel = (request: ApiRequest) => ({
  list: async (): Promise<Zone[]> => zoneList.parse(await request('/api/zones')),

  // The answers to writes are not read: the list is fetched again afterwards.
  save: async (zone: Zone): Promise<void> => {
    await request(`/api/zones/${zone.id}`, { method: 'PUT', body: zone })
  },
  remove: async (id: string): Promise<void> => {
    await request(`/api/zones/${id}`, { method: 'DELETE' })
  },
})
