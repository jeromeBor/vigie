import { createFleet, fleetSizeFromEnv } from '#shared/fleet'

export default defineEventHandler(() => createFleet(fleetSizeFromEnv(process.env.FLEET_SIZE)))
