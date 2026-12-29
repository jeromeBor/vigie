/** vigie/v1/vessels/{vesselId}/{state|command|ack} */

const ROOT = 'vigie/v1/vessels'

export type Channel = 'state' | 'command' | 'ack'

export const topicFor = (vesselId: string, channel: Channel) => `${ROOT}/${vesselId}/${channel}`
export const wildcardFor = (channel: Channel) => `${ROOT}/+/${channel}`

export function parseTopic(topic: string): { vesselId: string, channel: Channel } | null {
  const match = /^vigie\/v1\/vessels\/([^/]+)\/(state|command|ack)$/.exec(topic)
  return match ? { vesselId: match[1]!, channel: match[2] as Channel } : null
}
