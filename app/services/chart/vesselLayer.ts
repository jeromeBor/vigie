import Feature from 'ol/Feature'
import type { FeatureLike } from 'ol/Feature'
import LineString from 'ol/geom/LineString'
import Point from 'ol/geom/Point'
import VectorLayer from 'ol/layer/Vector'
import { fromLonLat } from 'ol/proj'
import VectorSource from 'ol/source/Vector'
import { Circle, Fill, RegularShape, Stroke, Style } from 'ol/style'
import type { LonLat } from '#shared/geo'
import type { VesselState, VesselType } from '#shared/schemas'
import { projectAll } from '~/helpers/projection'
import type { ChartPalette } from '~/utils/palette'

const COURSE_STEP = 5

export interface VesselLayerOptions {
  selectedId: string | null
  /** Positions are no longer being refreshed: draw ships hollow. */
  stale: boolean
  typeOf: (id: string) => VesselType | undefined
}

/** Ships, plus the wake and planned course of the selected one. */
export function createVesselLayer(initialPalette: ChartPalette) {
  let palette = initialPalette
  let options: VesselLayerOptions = { selectedId: null, stale: false, typeOf: () => undefined }

  const source = new VectorSource<Feature<Point>>()
  const styles = new Map<string, Style>()

  // Ships look alike apart from type and course: a few hundred shared styles cover any fleet.
  function styleFor(feature: FeatureLike): Style {
    const type = options.typeOf(feature.getId() as string) ?? 'cargo'
    const course = Math.round((feature.get('course') as number) / COURSE_STEP) * COURSE_STEP
    const key = `${type}:${course}:${options.stale}`
    let style = styles.get(key)
    if (!style) {
      const color = palette.vessels[type]
      style = new Style({
        image: new RegularShape({
          points: 3,
          radius: type === 'fishing' ? 7 : 10,
          rotation: (course * Math.PI) / 180,
          rotateWithView: true,
          scale: [0.62, 1],
          fill: new Fill({ color: options.stale ? palette.halo : color }),
          stroke: new Stroke({ color: options.stale ? color : palette.halo, width: options.stale ? 2 : 1 }),
        }),
      })
      styles.set(key, style)
    }
    return style
  }

  const layer = new VectorLayer({
    source,
    style: styleFor,
    zIndex: 30,
    // Keep ships moving while the user pans.
    updateWhileInteracting: true,
  })

  const wake = new Feature(new LineString([]))
  const plannedCourse = new Feature(new LineString([]))
  const ring = new Feature<Point>()
  const target = new Feature<Point>()
  const selectionLayer = new VectorLayer({
    source: new VectorSource({ features: [wake, plannedCourse, ring, target] as Feature[] }),
    zIndex: 20,
    updateWhileInteracting: true,
  })

  function restyleSelection() {
    wake.setStyle(new Style({ stroke: new Stroke({ color: palette.ink, width: 1.5, lineDash: [2, 4] }) }))
    plannedCourse.setStyle(new Style({ stroke: new Stroke({ color: palette.annotation, width: 2, lineDash: [10, 6] }) }))
    ring.setStyle(new Style({ image: new Circle({ radius: 16, stroke: new Stroke({ color: palette.annotation, width: 2 }) }) }))
    target.setStyle(new Style({
      image: new RegularShape({ points: 4, radius: 8, radius2: 0, stroke: new Stroke({ color: palette.annotation, width: 2 }) }),
    }))
  }
  restyleSelection()

  return {
    layers: [selectionLayer, layer],

    sync(states: ReadonlyMap<string, VesselState>, next: VesselLayerOptions) {
      if (next.stale !== options.stale) layer.changed()
      options = next
      const added: Feature<Point>[] = []
      for (const state of states.values()) {
        const coordinates = fromLonLat(state.position)
        const feature = source.getFeatureById(state.id) as Feature<Point> | null
        if (feature) {
          // Set silently first: moving the point is what triggers the redraw.
          feature.set('course', state.course, true)
          feature.getGeometry()!.setCoordinates(coordinates)
        }
        else {
          const created = new Feature({ geometry: new Point(coordinates), course: state.course })
          created.setId(state.id)
          added.push(created)
        }
      }
      if (added.length > 0) source.addFeatures(added)
    },

    showSelection(state: VesselState | null, trail: LonLat[]) {
      const here = state && fromLonLat(state.position)
      const destination = state?.destination && fromLonLat(state.destination)
      ring.setGeometry(here ? new Point(here) : undefined)
      wake.getGeometry()!.setCoordinates(here ? projectAll(trail) : [])
      plannedCourse.getGeometry()!.setCoordinates(here && destination ? [here, destination] : [])
      target.setGeometry(destination ? new Point(destination) : undefined)
    },

    setPalette(next: ChartPalette) {
      palette = next
      styles.clear()
      restyleSelection()
      layer.changed()
    },
  }
}
