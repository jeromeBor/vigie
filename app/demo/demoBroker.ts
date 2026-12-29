import type { Simulation } from '#shared/simulation'
import { answerCommand } from '#shared/simulation'
import { parseTopic, topicFor } from '#shared/topics'
import type { MessageClient } from '~/services/fleetStream'

const TICK_MS = 1000
const TIME_SCALE = 240

/**
 * Stands in for the MQTT client, the broker and the ship simulator in the online demo.
 * It speaks in topics and encoded payloads like the real one, so the rest of the app
 * takes exactly the same path. It also drops the connection when the browser goes offline.
 */
export class DemoBroker implements MessageClient {
  connected = false
  private readonly listeners = new Map<string, ((topic: string, payload: Uint8Array) => void)[]>()
  private readonly simulation: Promise<Simulation>
  private timer: ReturnType<typeof setInterval> | undefined
  private ended = false

  constructor(simulation: Promise<Simulation>) {
    this.simulation = simulation
    window.addEventListener('offline', this.disconnect)
    this.reconnect()
  }

  on(event: string, listener: (topic: string, payload: Uint8Array) => void) {
    this.listeners.set(event, [...this.listeners.get(event) ?? [], listener])
  }

  /** Every topic is delivered to the only client there is. */
  subscribe() {}

  publish(topic: string, message: string) {
    const vesselId = parseTopic(topic)?.vesselId
    if (!vesselId || !this.connected) return
    void this.simulation.then((simulation) => {
      const ack = answerCommand(simulation, vesselId, message)
      if (ack) this.deliver(topicFor(vesselId, 'ack'), ack)
      this.publishStates(simulation)
    })
  }

  reconnect() {
    if (this.connected || this.ended || !navigator.onLine) return
    void this.simulation.then((simulation) => {
      if (this.connected || this.ended || !navigator.onLine) return
      this.connected = true
      this.emit('connect')
      this.publishStates(simulation)
      this.timer = setInterval(() => {
        simulation.tick((TICK_MS / 1000) * TIME_SCALE)
        this.publishStates(simulation)
      }, TICK_MS)
    })
  }

  end() {
    this.ended = true
    window.removeEventListener('offline', this.disconnect)
    this.disconnect()
  }

  private readonly disconnect = () => {
    clearInterval(this.timer)
    this.connected = false
    this.emit('close')
  }

  private publishStates(simulation: Simulation) {
    for (const state of simulation.states(Date.now())) this.deliver(topicFor(state.id, 'state'), state)
  }

  private deliver(topic: string, message: object) {
    if (this.connected) this.emit('message', topic, new TextEncoder().encode(JSON.stringify(message)))
  }

  private emit(event: string, topic = '', payload = new Uint8Array()) {
    for (const listener of this.listeners.get(event) ?? []) listener(topic, payload)
  }
}

/** Simulated time already elapsed today: a reload finds the ships where they would have been. */
export function secondsAtSeaToday(now: number): number {
  const day = 24 * 60 * 60 * 1000
  return ((now % day) / 1000) * TIME_SCALE
}
