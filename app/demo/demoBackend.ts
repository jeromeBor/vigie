import { createFleet } from '#shared/fleet'
import type { Ring } from '#shared/geo'
import { Simulation } from '#shared/simulation'
import type { Backend } from '~/services/backend'
import { DEMO_FLEET_SIZE, createDemoApi, createDemoApiWithoutStorage } from './demoApi'
import { DemoBroker, secondsAtSeaToday } from './demoBroker'

/** The whole back end in the page, for static hosting such as GitHub Pages. */
export async function createDemoBackend(landUrl: string): Promise<Backend> {
  return {
    request: await createDemoApi().catch(createDemoApiWithoutStorage),
    connect: () => new DemoBroker(startSimulation(landUrl)),
  }
}

async function startSimulation(landUrl: string): Promise<Simulation> {
  const land = await $fetch<{ geometry: { coordinates: Ring[][] } }>(landUrl, { baseURL: '/', responseType: 'json' })
  const simulation = new Simulation(createFleet(DEMO_FLEET_SIZE), land.geometry.coordinates.map(rings => rings[0]!))
  simulation.tick(secondsAtSeaToday(Date.now()))
  return simulation
}
