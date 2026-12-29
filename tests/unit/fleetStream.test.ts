import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { VesselState } from '#shared/schemas'
import { topicFor } from '#shared/topics'
import { CommandTimeoutError, createFleetStream } from '~/services/fleetStream'
import { aState } from '../support/factories'

class FakeClient extends EventEmitter {
  connected = false
  subscribe = vi.fn()
  publish = vi.fn()
  reconnect = vi.fn()
  end = vi.fn()

  receive(topic: string, payload: unknown) {
    const text = typeof payload === 'string' ? payload : JSON.stringify(payload)
    this.emit('message', topic, new TextEncoder().encode(text))
  }
}

describe('fleet stream', () => {
  let client: FakeClient
  let nextFrame: () => void
  const onStates = vi.fn<(states: VesselState[]) => void>()
  const onStatus = vi.fn()
  const schedule = vi.fn((flush: () => void) => {
    nextFrame = flush
  })
  let stream: ReturnType<typeof createFleetStream>

  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    client = new FakeClient()
    stream = createFleetStream({ client, onStates, onStatus, schedule })
  })
  afterEach(() => void vi.useRealTimers())

  it('subscribes again after every connection', () => {
    client.emit('connect')
    client.emit('connect')
    expect(client.subscribe.mock.calls.filter(([topic]) => topic === 'vigie/v1/vessels/+/state')).toHaveLength(2)
  })

  it('reports the state of the connection', () => {
    client.emit('connect')
    client.emit('close')
    client.emit('reconnect')
    expect(onStatus.mock.calls.flat()).toEqual(['connecting', 'live', 'disconnected', 'connecting'])
  })

  it('delivers one batch per frame, keeping the latest message of each vessel', () => {
    client.receive(topicFor('v0001', 'state'), aState({ ts: 1 }))
    client.receive(topicFor('v0002', 'state'), aState({ id: 'v0002', ts: 1 }))
    client.receive(topicFor('v0001', 'state'), aState({ ts: 2 }))
    expect(onStates).not.toHaveBeenCalled()

    nextFrame()
    expect(schedule).toHaveBeenCalledTimes(1)
    expect(onStates).toHaveBeenCalledExactlyOnceWith([aState({ ts: 2 }), aState({ id: 'v0002', ts: 1 })])
  })

  it.each([
    ['malformed JSON', topicFor('v0001', 'state'), '{nope'],
    ['an impossible position', topicFor('v0001', 'state'), aState({ position: [5, 141] })],
    ['a vessel speaking for another', topicFor('v0002', 'state'), aState({ id: 'v0001' })],
    ['an unknown topic', 'somewhere/else', aState()],
  ])('ignores %s', (_, topic, payload) => {
    client.receive(topic, payload)
    expect(schedule).not.toHaveBeenCalled()
  })

  it('matches each acknowledgement to its command', async () => {
    const first = stream.send('v0001', { type: 'resume' })
    const second = stream.send('v0001', { type: 'divert', destination: [5, 41] })
    const [firstSent, secondSent] = client.publish.mock.calls.map(([, body]) => JSON.parse(body as string))
    expect(secondSent).toMatchObject({ type: 'divert', destination: [5, 41] })

    client.receive(topicFor('v0001', 'ack'), { requestId: secondSent.requestId, accepted: false, reason: 'crosses-land' })
    client.receive(topicFor('v0001', 'ack'), { requestId: firstSent.requestId, accepted: true })

    await expect(first).resolves.toMatchObject({ accepted: true })
    await expect(second).resolves.toMatchObject({ accepted: false, reason: 'crosses-land' })
  })

  it('gives up when nobody answers', async () => {
    const answer = expect(stream.send('v0001', { type: 'resume' })).rejects.toThrow(CommandTimeoutError)
    vi.advanceTimersByTime(5000)
    await answer
  })

  it('delivers nothing once closed', () => {
    client.receive(topicFor('v0001', 'state'), aState())
    stream.close()
    nextFrame()
    expect(onStates).not.toHaveBeenCalled()
  })
})
