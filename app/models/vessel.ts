import { z } from 'zod'
import { vesselSchema } from '#shared/schemas'
import type { Vessel } from '#shared/schemas'
import type { ApiRequest } from './request'

const vesselList = z.array(vesselSchema)

/** The ship registry, read-only. */
export const createVesselModel = (request: ApiRequest) => ({
  list: async (): Promise<Vessel[]> => vesselList.parse(await request('/api/vessels')),
})
