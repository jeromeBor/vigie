import { createFleet } from '#shared/fleet'
import type { Ring } from '#shared/geo'
import { Simulation } from '#shared/simulation'
import type { Backend, FleetApi } from '~/services/backend'
import { DEMO_FLEET_SIZE, createDemoApi } from './demoApi'
import { DemoBroker, secondsAtSeaToday } from './demoBroker'

/** The whole back end in the page, for static hosting such as GitHub Pages. */
export async function createDemoBackend(landUrl: string): Promise<Backend> {
  return {
    api: await createDemoApi().catch(() => apiWithoutStorage()),
    connect: () => new DemoBroker(startSimulation(landUrl)),
  }
}

async function startSimulation(landUrl: string): Promise<Simulation> {
  const land = await $fetch<{ geometry: { coordinates: Ring[][] } }>(landUrl, { baseURL: '/', responseType: 'json' })
  const simulation = new Simulation(createFleet(DEMO_FLEET_SIZE), land.geometry.coordinates.map(rings => rings[0]!))
  simulation.tick(secondsAtSeaToday(Date.now()))
  return simulation
}

/** Private browsing can block IndexedDB: zones then last as long as the tab. */
function apiWithoutStorage(): FleetApi {
  const zones = new Map<string, Parameters<FleetApi['saveZone']>[0]>()
  return {
    listVessels: async () => createFleet(DEMO_FLEET_SIZE),
    listZones: async () => [...zones.values()],
    saveZone: async zone => zones.set(zone.id, zone),
    deleteZone: async id => zones.delete(id),
  }
}
