import mqtt from 'mqtt'
import type { MqttClient } from 'mqtt'
import type { CommandAck, VesselCommand, VesselState } from '../../shared/schemas.ts'
import { parseTopic, topicFor, wildcardFor } from '../../shared/topics.ts'

/** Runs in Node, next to Cypress: plays the part of the ships on the real broker. */
export function createBrokerTasks(url: string) {
  let connection: Promise<MqttClient> | null = null
  const commands = new Map<string, VesselCommand>()

  const connect = () => connection ??= mqtt.connectAsync(url).then(async (client) => {
    client.on('message', (topic, payload) => {
      const parsed = parseTopic(topic)
      if (parsed) commands.set(parsed.vesselId, JSON.parse(payload.toString()) as VesselCommand)
    })
    await client.subscribeAsync(wildcardFor('command'), { qos: 1 })
    return client
  })

  return {
    async 'mqtt:state'(state: VesselState) {
      const client = await connect()
      await client.publishAsync(topicFor(state.id, 'state'), JSON.stringify(state), { qos: 1 })
      return null
    },
    async 'mqtt:ack'({ vesselId, ack }: { vesselId: string, ack: CommandAck }) {
      const client = await connect()
      await client.publishAsync(topicFor(vesselId, 'ack'), JSON.stringify(ack), { qos: 1 })
      return null
    },
    /** Waits for the browser to send an order to this ship, and returns it. */
    async 'mqtt:command'(vesselId: string) {
      await connect()
      for (let attempt = 0; attempt < 50; attempt++) {
        const command = commands.get(vesselId)
        if (command) {
          commands.delete(vesselId)
          return command
        }
        await new Promise(resolve => setTimeout(resolve, 100))
      }
      throw new Error(`No order received for ${vesselId}`)
    },
  }
}
