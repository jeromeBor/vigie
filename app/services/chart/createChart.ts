import Feature from 'ol/Feature'
import type { FeatureLike } from 'ol/Feature'
import OlMap from 'ol/Map'
import View from 'ol/View'
import { defaults as defaultControls } from 'ol/control/defaults'
import ScaleLine from 'ol/control/ScaleLine'
import { boundingExtent } from 'ol/extent'
import GeoJSON from 'ol/format/GeoJSON'
import Point from 'ol/geom/Point'
import Graticule from 'ol/layer/Graticule'
import VectorLayer from 'ol/layer/Vector'
import { fromLonLat, transformExtent } from 'ol/proj'
import VectorSource from 'ol/source/Vector'
import { Circle, Fill, Stroke, Style, Text } from 'ol/style'
import type { LonLat } from '#shared/geo'
import { projectAll } from '~/helpers/projection'
import type { ChartPalette } from '~/utils/palette'

export const CHART_FONT = 'B612, sans-serif'

const ports: [name: string, position: LonLat][] = [
  ['Marseille', [5.37, 43.3]], ['Toulon', [5.93, 43.12]], ['Barcelona', [2.17, 41.38]],
  ['Valencia', [-0.33, 39.45]], ['Alicante', [-0.48, 38.34]], ['Palma', [2.63, 39.56]],
  ['Genoa', [8.93, 44.41]], ['Ajaccio', [8.74, 41.92]], ['Olbia', [9.5, 40.92]],
  ['Cagliari', [9.11, 39.21]], ['Naples', [14.25, 40.84]], ['Palermo', [13.36, 38.12]],
  ['Tunis', [10.25, 36.82]], ['Algiers', [3.06, 36.77]], ['Oran', [-0.64, 35.71]],
]

/** A self-contained basemap: no tile server, so nothing is missing offline. */
export function createChart(target: HTMLElement, initialPalette: ChartPalette, landUrl: string) {
  let palette = initialPalette

  const landSource = new VectorSource({ url: landUrl, format: new GeoJSON() })

  // The coast is stroked very wide in the shoal tint underneath, the way charts shade shallow water.
  const shoals = new VectorLayer({
    source: landSource,
    style: () => new Style({ stroke: new Stroke({ color: palette.shoal, width: 16, lineJoin: 'round' }) }),
  })
  const land = new VectorLayer({
    source: landSource,
    style: () => new Style({
      fill: new Fill({ color: palette.land }),
      stroke: new Stroke({ color: palette.coast, width: 1 }),
    }),
  })

  const portLayer = new VectorLayer({
    source: new VectorSource({
      features: ports.map(([name, position]) => new Feature({ name, geometry: new Point(fromLonLat(position)) })),
    }),
    declutter: true,
    style: (feature: FeatureLike) => new Style({
      image: new Circle({ radius: 2.5, fill: new Fill({ color: palette.ink }) }),
      text: new Text({
        text: feature.get('name') as string,
        font: `12px ${CHART_FONT}`,
        offsetY: -11,
        fill: new Fill({ color: palette.ink }),
        stroke: new Stroke({ color: palette.land, width: 3 }),
      }),
    }),
  })

  const graticule = () => new Graticule({
    strokeStyle: new Stroke({ color: palette.grid, width: 1 }),
    showLabels: true,
    wrapX: false,
    targetSize: 140,
    lonLabelPosition: 0.015,
    latLabelPosition: 0.985,
    lonLabelStyle: labelStyle('bottom'),
    latLabelStyle: labelStyle('middle'),
  })
  const labelStyle = (textBaseline: CanvasTextBaseline) => new Text({
    font: `11px ${CHART_FONT}`,
    textBaseline,
    textAlign: textBaseline === 'middle' ? 'end' : 'center',
    fill: new Fill({ color: palette.ink }),
    stroke: new Stroke({ color: palette.halo, width: 3 }),
  })

  const map = new OlMap({
    target,
    layers: [shoals, land, graticule(), portLayer],
    controls: defaultControls({ rotate: false, attribution: false })
      .extend([new ScaleLine({ units: 'nautical', minWidth: 80 })]),
    view: new View({
      center: fromLonLat([6, 41]),
      zoom: 6.6,
      minZoom: 5,
      maxZoom: 13,
      extent: transformExtent([-8, 33, 20, 47], 'EPSG:4326', 'EPSG:3857'),
      showFullExtent: true,
    }),
  })

  function applyBackground() {
    target.style.backgroundColor = palette.sea
  }
  applyBackground()

  return {
    map,
    setPalette(next: ChartPalette) {
      palette = next
      applyBackground()
      for (const layer of [shoals, land, portLayer]) layer.changed()
      // Graticule styles are fixed at construction.
      map.getLayers().setAt(2, graticule())
    },
    show(points: LonLat[]) {
      const projected = projectAll(points)
      if (projected.length === 0) return
      map.getView().fit(boundingExtent(projected), {
        padding: [90, 90, 90, 90],
        maxZoom: Math.max(map.getView().getZoom() ?? 0, 8.5),
        duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350,
      })
    },
  }
}
