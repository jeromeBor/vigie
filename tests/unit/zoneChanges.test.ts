import { QueryClient, onlineManager } from '@tanstack/vue-query'
import { dehydrate, hydrate } from '@tanstack/query-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerZoneChanges } from '~/composables/useZones'
import { httpRequest } from '~/services/backend'
import type { ZoneChange } from '~/utils/pendingZones'
import { aZone } from '../support/factories'

const zone = aZone()
const save: ZoneChange = { type: 'save', zone }
const remove: ZoneChange = { type: 'delete', id: zone.id }

function createClient(onRefused = vi.fn()) {
  const client = new QueryClient()
  registerZoneChanges(client, httpRequest, onRefused)
  return client
}

const change = (client: QueryClient, variables: ZoneChange) =>
  client.getMutationCache()
    .build<unknown, Error, ZoneChange, unknown>(client, { ...client.getMutationDefaults(['zones', 'change']), mutationKey: ['zones', 'change'] })
    .execute(variables)
    .catch(() => {})

describe('zone changes', () => {
  const request = vi.fn<(url: string, options: { method: string }) => Promise<void>>()

  beforeEach(() => {
    request.mockReset().mockResolvedValue(undefined)
    vi.stubGlobal('$fetch', request)
  })
  afterEach(() => {
    onlineManager.setOnline(true)
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('waits for the connection, then sends in order', async () => {
    onlineManager.setOnline(false)
    const client = createClient()
    const all = Promise.all([change(client, save), change(client, remove)])
    await Promise.resolve()
    expect(request).not.toHaveBeenCalled()

    onlineManager.setOnline(true)
    await client.resumePausedMutations()
    await all
    expect(request.mock.calls.map(([, { method }]) => method)).toEqual(['PUT', 'DELETE'])
  })

  it('survives a reload while offline', async () => {
    onlineManager.setOnline(false)
    const before = createClient()
    void change(before, save)
    // Let it reach the network check, and pause there for good.
    await new Promise(resolve => setTimeout(resolve))
    // What IndexedDB does to it: a structured clone, functions gone.
    const stored = structuredClone(dehydrate(before))

    const after = createClient()
    hydrate(after, stored)
    onlineManager.setOnline(true)
    await after.resumePausedMutations()
    expect(request).toHaveBeenCalledExactlyOnceWith(`/api/zones/${zone.id}`, { method: 'PUT', body: zone })
  })

  it('keeps trying while the server is unreachable', async () => {
    vi.useFakeTimers()
    request.mockRejectedValueOnce(new TypeError('network')).mockRejectedValueOnce({ statusCode: 503 })
    const done = change(createClient(), save)
    await vi.advanceTimersByTimeAsync(5000)
    await done
    expect(request).toHaveBeenCalledTimes(3)
  })

  it('stops and says so when the server refuses', async () => {
    const onRefused = vi.fn()
    request.mockRejectedValue({ statusCode: 400 })
    await change(createClient(onRefused), save)
    expect(request).toHaveBeenCalledTimes(1)
    expect(onRefused).toHaveBeenCalledWith(save)
  })
})
