import mqtt from 'mqtt'
import type { Vessel, Zone } from '#shared/schemas'
import type { MessageClient } from './fleetStream'

export interface FleetApi {
  listVessels(): Promise<Vessel[]>
  listZones(): Promise<Zone[]>
  saveZone(zone: Zone): Promise<unknown>
  deleteZone(id: string): Promise<unknown>
}

/** Everything the app needs from the outside: a REST API and a message broker. */
export interface Backend {
  api: FleetApi
  connect(): MessageClient
}

export const httpApi: FleetApi = {
  listVessels: () => $fetch<Vessel[]>('/api/vessels'),
  listZones: () => $fetch<Zone[]>('/api/zones'),
  saveZone: zone => $fetch(`/api/zones/${zone.id}`, { method: 'PUT', body: zone }),
  deleteZone: id => $fetch(`/api/zones/${id}`, { method: 'DELETE' }),
}

export function createServerBackend(mqttUrl: string): Backend {
  return {
    api: httpApi,
    connect: () => mqtt.connect(mqttUrl || defaultBrokerUrl(), { reconnectPeriod: 3000, connectTimeout: 10_000 }),
  }
}

function defaultBrokerUrl() {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws'
  return `${scheme}://${location.hostname}:9001`
}
