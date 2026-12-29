/**
 * Builds public/map/land.json from Natural Earth (public domain), cropped to the
 * western Mediterranean. Run once with `npm run basemap`; the result is committed.
 */
import { readFile, writeFile } from 'node:fs/promises'
import bboxClip from '@turf/bbox-clip'
import { feature } from 'topojson-client'

const BBOX = [-12, 30, 24, 50]
const round = n => Math.round(n * 1e4) / 1e4

const topology = JSON.parse(await readFile(new URL('../node_modules/world-atlas/land-10m.json', import.meta.url), 'utf8'))

const polygons = feature(topology, topology.objects.land).features
  .flatMap(f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)
  .map(coordinates => bboxClip({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates } }, BBOX))
  .flatMap(f => f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates)
  .filter(rings => rings.length > 0 && rings[0].length > 3)
  .map(rings => rings.map(ring => ring.map(([x, y]) => [round(x), round(y)])))

await writeFile(
  new URL('../public/map/land.json', import.meta.url),
  JSON.stringify({ type: 'Feature', properties: {}, geometry: { type: 'MultiPolygon', coordinates: polygons } }),
)
console.log(`${polygons.length} polygons written`)
