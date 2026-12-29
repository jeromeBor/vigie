import { ackSchema, vesselStateSchema } from '#shared/schemas'
import type { CommandAck, VesselCommand, VesselState } from '#shared/schemas'
import { parseTopic, topicFor, wildcardFor } from '#shared/topics'

export type StreamStatus = 'connecting' | 'live' | 'disconnected'
/** A command without the correlation id, which the stream adds itself. */
export type VesselOrder = VesselCommand extends infer C ? C extends VesselCommand ? Omit<C, 'requestId'> : never : never

/** The part of an MQTT client that is used here. The online demo provides its own. */
export interface MessageClient {
  readonly connected: boolean
  on(event: 'connect' | 'reconnect' | 'close' | 'error', listener: () => void): unknown
  on(event: 'message', listener: (topic: string, payload: Uint8Array) => void): unknown
  subscribe(topic: string, options: { qos: 0 | 1 }): unknown
  publish(topic: string, message: string, options: { qos: 0 | 1 }): unknown
  reconnect(): unknown
  end(force: boolean): unknown
}

interface FleetStreamOptions {
  client: MessageClient
  onStates: (states: VesselState[]) => void
  onStatus: (status: StreamStatus) => void
  /** When to hand buffered messages over; once per frame by default. */
  schedule?: (flush: () => void) => void
  ackTimeoutMs?: number
}

export class CommandTimeoutError extends Error {
  override name = 'CommandTimeoutError'
}

/**
 * Turns raw MQTT traffic into validated, batched updates.
 *
 * With thousands of vessels, one store write per message would mean thousands of
 * renders per second. Messages are coalesced instead (last one wins per vessel) and
 * delivered once per frame. In a background tab frames stop, and the buffer stays
 * bounded by the size of the fleet.
 */
export function createFleetStream(options: FleetStreamOptions) {
  const { client, onStates, onStatus, ackTimeoutMs = 5000 } = options
  const schedule = options.schedule ?? (flush => requestAnimationFrame(flush))

  const buffer = new Map<string, VesselState>()
  const awaitingAck = new Map<string, (ack: CommandAck) => void>()
  let flushScheduled = false
  let closed = false

  function flush() {
    flushScheduled = false
    if (closed || buffer.size === 0) return
    const states = [...buffer.values()]
    buffer.clear()
    onStates(states)
  }

  function onMessage(topic: string, payload: Uint8Array) {
    const parsed = parseTopic(topic)
    if (!parsed) return

    let json: unknown
    try {
      json = JSON.parse(new TextDecoder().decode(payload))
    }
    catch {
      return
    }

    if (parsed.channel === 'state') {
      const state = vesselStateSchema.safeParse(json)
      if (!state.success || state.data.id !== parsed.vesselId) return
      buffer.set(state.data.id, state.data)
      if (!flushScheduled) {
        flushScheduled = true
        schedule(flush)
      }
    }
    else if (parsed.channel === 'ack') {
      const ack = ackSchema.safeParse(json)
      if (ack.success) awaitingAck.get(ack.data.requestId)?.(ack.data)
    }
  }

  function onConnect() {
    client.subscribe(wildcardFor('state'), { qos: 0 })
    client.subscribe(wildcardFor('ack'), { qos: 1 })
    onStatus('live')
  }

  client.on('connect', onConnect)
  client.on('reconnect', () => onStatus('connecting'))
  client.on('close', () => onStatus('disconnected'))
  // Without a listener, Node-style emitters throw. 'close' follows and carries the status.
  client.on('error', () => {})
  client.on('message', onMessage)
  onStatus('connecting')
  if (client.connected) onConnect()

  return {
    /** MQTT has no request/response: match the ack to the command with a correlation id. */
    send(vesselId: string, order: VesselOrder): Promise<CommandAck> {
      const requestId = crypto.randomUUID()
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          awaitingAck.delete(requestId)
          reject(new CommandTimeoutError(`No answer from ${vesselId}`))
        }, ackTimeoutMs)
        awaitingAck.set(requestId, (ack) => {
          clearTimeout(timer)
          awaitingAck.delete(requestId)
          resolve(ack)
        })
        client.publish(topicFor(vesselId, 'command'), JSON.stringify({ requestId, ...order }), { qos: 1 })
      })
    },
    reconnect: () => {
      if (!client.connected) client.reconnect()
    },
    close() {
      closed = true
      client.end(true)
    },
  }
}

export type FleetStream = ReturnType<typeof createFleetStream>
