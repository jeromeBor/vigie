import { describe, expect, it, vi } from 'vitest'
import type { ApiRequest } from '~/models/request'
import { createVesselModel } from '~/models/vessel'
import { createZoneModel } from '~/models/zone'
import { aVessel, aZone } from '../support/factories'

const answering = (response: unknown) => vi.fn<ApiRequest>().mockResolvedValue(response)

describe('vessel model', () => {
  it('lists the registry', async () => {
    const request = answering([aVessel()])
    await expect(createVesselModel(request).list()).resolves.toEqual([aVessel()])
    expect(request).toHaveBeenCalledWith('/api/vessels')
  })

  it('rejects a response that breaks the contract', async () => {
    await expect(createVesselModel(answering([{ id: 'v0001' }])).list()).rejects.toThrow()
  })
})

describe('zone model', () => {
  it('lists zones, and rejects malformed ones', async () => {
    await expect(createZoneModel(answering([aZone()])).list()).resolves.toEqual([aZone()])
    await expect(createZoneModel(answering([aZone({ ring: [] })])).list()).rejects.toThrow()
  })

  it('saves and removes by id', async () => {
    const request = answering(undefined)
    const model = createZoneModel(request)
    const zone = aZone()
    await model.save(zone)
    await model.remove(zone.id)
    expect(request.mock.calls).toEqual([
      [`/api/zones/${zone.id}`, { method: 'PUT', body: zone }],
      [`/api/zones/${zone.id}`, { method: 'DELETE' }],
    ])
  })
})
