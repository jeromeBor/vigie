import mqtt from 'mqtt'
import type { ApiRequest } from '~/models/request'
import type { MessageClient } from './fleetStream'

/** Everything the app needs from the outside: a REST API and a message broker. */
export interface Backend {
  request: ApiRequest
  connect(): MessageClient
}

export const httpRequest: ApiRequest = (path, options) => $fetch<unknown>(path, options)

export function createServerBackend(mqttUrl: string): Backend {
  return {
    request: httpRequest,
    connect: () => mqtt.connect(mqttUrl || defaultBrokerUrl(), { reconnectPeriod: 3000, connectTimeout: 10_000 }),
  }
}

function defaultBrokerUrl() {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
  return `${scheme}://${location.hostname}:9001`
}
