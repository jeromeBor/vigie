import mqtt from 'mqtt'
import { createFleet, fleetSizeFromEnv } from '../shared/fleet.ts'
import { answerCommand, Simulation } from '../shared/simulation.ts'
import { parseTopic, topicFor, wildcardFor } from '../shared/topics.ts'
import { startBroker } from './broker.ts'
import { loadLand } from './land.ts'

const port = Number(process.env.MQTT_PORT ?? 9001)
const tickMs = Number(process.env.TICK_MS ?? 1000)
/** One real second is this many seconds at sea, so that movement shows on the chart. */
const timeScale = Number(process.env.TIME_SCALE ?? 240)
/** The e2e suite turns the fleet off and publishes its own messages. */
const simulate = process.env.SIMULATE !== 'false'

const broker = await startBroker(port)
console.log(`[broker] ws://localhost:${port}`)

if (simulate) {
  const fleet = createFleet(fleetSizeFromEnv(process.env.FLEET_SIZE))
  const simulation = new Simulation(fleet, loadLand())
  // A regular MQTT client: it would work the same against Mosquitto or EMQX.
  const client = mqtt.connect(`ws://localhost:${port}`, { clientId: 'vigie-simulator' })

  const publishStates = () => {
    for (const state of simulation.states(Date.now())) {
      // Retained, so that a new tab sees the whole fleet at once.
      client.publish(topicFor(state.id, 'state'), JSON.stringify(state), { qos: 0, retain: true })
    }
  }

  client.on('connect', () => {
    client.subscribe(wildcardFor('command'), { qos: 1 })
    publishStates()
    console.log(`[simulator] ${fleet.length} vessels, one update every ${tickMs} ms`)
  })

  client.on('message', (topic, payload) => {
    const parsed = parseTopic(topic)
    if (parsed?.channel !== 'command') return
    const ack = answerCommand(simulation, parsed.vesselId, payload.toString())
    if (ack) client.publish(topicFor(parsed.vesselId, 'ack'), JSON.stringify(ack), { qos: 1 })
  })

  setInterval(() => {
    simulation.tick((tickMs / 1000) * timeScale)
    publishStates()
  }, tickMs)
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void broker.close().then(() => process.exit(0)))
}
