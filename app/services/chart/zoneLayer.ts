import Feature from 'ol/Feature'
import type { FeatureLike } from 'ol/Feature'
import Polygon from 'ol/geom/Polygon'
import Draw from 'ol/interaction/Draw'
import VectorLayer from 'ol/layer/Vector'
import { fromLonLat, toLonLat } from 'ol/proj'
import VectorSource from 'ol/source/Vector'
import { Circle, Fill, Stroke, Style, Text } from 'ol/style'
import type { LonLat } from '#shared/geo'
import type { DisplayedZone } from '~/utils/pendingZones'
import type { ChartPalette } from '~/utils/palette'
import { CHART_FONT } from './createChart'

const toPolygon = (ring: LonLat[]) => {
  const coordinates = ring.map(point => fromLonLat(point))
  return new Polygon([[...coordinates, coordinates[0]!]])
}

/** Watched zones, and the tool to draw them. */
export function createZoneLayer(initialPalette: ChartPalette) {
  let palette = initialPalette
  const source = new VectorSource<Feature<Polygon>>()

  const outline = (pending: boolean) => new Stroke({
    color: palette.annotation,
    width: 2,
    // Dashed until the server has it.
    lineDash: pending ? [6, 6] : undefined,
  })

  const layer = new VectorLayer({
    source,
    zIndex: 10,
    style: (feature: FeatureLike) => new Style({
      fill: new Fill({ color: palette.annotationFill }),
      stroke: outline(feature.get('pending') as boolean),
      text: new Text({
        text: feature.get('name') as string,
        font: `13px ${CHART_FONT}`,
        fill: new Fill({ color: palette.annotation }),
        stroke: new Stroke({ color: palette.halo, width: 3 }),
        overflow: true,
      }),
    }),
  })

  return {
    layer,

    sync(zones: DisplayedZone[], draft: LonLat[] | null) {
      const shown = draft ? [...zones, { name: '', ring: draft, pending: true }] : zones
      source.clear(true)
      source.addFeatures(shown.map(({ name, ring, pending }) => new Feature({ geometry: toPolygon(ring), name, pending })))
    },

    createDrawing(onDone: (ring: LonLat[]) => void): Draw {
      const draw = new Draw({
        type: 'Polygon',
        style: () => new Style({
          fill: new Fill({ color: palette.annotationFill }),
          stroke: outline(true),
          image: new Circle({ radius: 5, fill: new Fill({ color: palette.annotation }) }),
        }),
      })
      draw.on('drawend', ({ feature }) => {
        const [ring] = (feature.getGeometry() as Polygon).getCoordinates()
        onDone(ring!.slice(0, -1).map(point => toLonLat(point) as LonLat))
      })
      return draw
    },

    setPalette(next: ChartPalette) {
      palette = next
      layer.changed()
    },
  }
}
