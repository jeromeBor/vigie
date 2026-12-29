<script setup lang="ts">
import type { MapBrowserEvent } from 'ol'
import type Draw from 'ol/interaction/Draw'
import Overlay from 'ol/Overlay'
import { fromLonLat } from 'ol/proj'
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import type { LonLat } from '#shared/geo'
import type { Vessel } from '#shared/schemas'
import { formatCourse, formatSpeed } from '~/helpers/format'
import { unproject } from '~/helpers/projection'
import { createChart } from '~/services/chart/createChart'
import { createVesselLayer } from '~/services/chart/vesselLayer'
import { createZoneLayer } from '~/services/chart/zoneLayer'
import { useFleetStore } from '~/stores/fleet'
import { useInterfaceStore } from '~/stores/interface'
import type { DisplayedZone } from '~/utils/pendingZones'
import { dayPalette, nightPalette } from '~/utils/palette'

const props = defineProps<{
  vessels: ReadonlyMap<string, Vessel>
  zones: DisplayedZone[]
  night: boolean
}>()
const emit = defineEmits<{ destination: [point: LonLat] }>()

const fleet = useFleetStore()
const ui = useInterfaceStore()

const landUrl = `${useRuntimeConfig().app.baseURL}map/land.json`

const container = useTemplateRef('container')
const callout = useTemplateRef('callout')

/** What is on the canvas, not just in the store: the e2e tests wait for it before clicking. */
const drawnCount = ref(0)

let teardown = () => {}

onMounted(() => {
  const palette = () => props.night ? nightPalette : dayPalette
  const chart = createChart(container.value!, palette(), landUrl)
  const vesselLayer = createVesselLayer(palette())
  const zoneLayer = createZoneLayer(palette())
  const { map } = chart

  map.addLayer(zoneLayer.layer)
  for (const layer of vesselLayer.layers) map.addLayer(layer)

  const calloutOverlay = new Overlay({
    element: callout.value!,
    offset: [18, -14],
    positioning: 'bottom-left',
    // Clicks and drags on the callout must still reach the chart.
    stopEvent: false,
  })
  map.addOverlay(calloutOverlay)

  watch(
    [() => fleet.states, () => fleet.selectedId, () => ui.stream, () => props.vessels],
    () => {
      vesselLayer.sync(fleet.states, {
        selectedId: fleet.selectedId,
        stale: ui.stream !== 'live',
        typeOf: id => props.vessels.get(id)?.type,
      })
      const { selected } = fleet
      vesselLayer.showSelection(selected, selected ? fleet.trailOf(selected.id) : [])
      calloutOverlay.setPosition(selected ? fromLonLat(selected.position) : undefined)
    },
    { immediate: true },
  )

  watch(
    [() => props.zones, () => ui.draftRing],
    ([zones, draft]) => zoneLayer.sync(zones, draft),
    { immediate: true },
  )

  watch(() => props.night, () => {
    chart.setPalette(palette())
    vesselLayer.setPalette(palette())
    zoneLayer.setPalette(palette())
  })

  watch(() => ui.focus, focus => focus && chart.show(focus.points))

  let drawing: Draw | null = null
  watch(() => ui.mode, (mode) => {
    if (drawing) map.removeInteraction(drawing)
    drawing = null
    if (mode !== 'draw-zone') return
    drawing = zoneLayer.createDrawing((ring) => {
      ui.draftRing = ring
      // Leaving draw mode at once would let this same click select a ship.
      setTimeout(() => ui.setMode('browse'))
    })
    map.addInteraction(drawing)
  }, { immediate: true })

  function vesselAt(event: MapBrowserEvent): string | null {
    const feature = map.forEachFeatureAtPixel(event.pixel, found => found, {
      layerFilter: layer => layer === vesselLayer.layers.at(-1),
      hitTolerance: 6,
    })
    return (feature?.getId() as string | undefined) ?? null
  }

  map.on('click', (event) => {
    if (ui.mode === 'divert') emit('destination', unproject(event.coordinate))
    else if (ui.mode === 'browse') fleet.select(vesselAt(event))
  })

  map.on('rendercomplete', () => {
    drawnCount.value = fleet.states.size
  })

  map.on('pointermove', (event) => {
    if (event.dragging) return
    container.value!.style.cursor = ui.mode !== 'browse' ? 'crosshair' : vesselAt(event) ? 'pointer' : ''
  })

  const cancelOnEscape = (event: KeyboardEvent) => {
    if (event.key === 'Escape') ui.setMode('browse')
  }
  window.addEventListener('keydown', cancelOnEscape)

  // Canvas text falls back to another font until B612 has loaded.
  void document.fonts.ready.then(() => map.getAllLayers().forEach(layer => layer.changed()))

  teardown = () => {
    window.removeEventListener('keydown', cancelOnEscape)
    map.setTarget(undefined)
    map.dispose()
  }
})

onBeforeUnmount(() => teardown())
</script>

<template>
  <div class="chart">
    <div
      ref="container"
      class="chart__canvas"
      data-cy="chart"
      :data-vessel-count="drawnCount"
      tabindex="0"
      role="application"
      aria-label="Fleet chart. Ships are also listed in the panel."
    />
    <div class="chart__callout-host">
      <div
        ref="callout"
        class="callout"
        data-cy="callout"
      >
        <template v-if="fleet.selected">
          <strong>{{ vessels.get(fleet.selected.id)?.name ?? fleet.selected.id }}</strong>
          <span>{{ formatSpeed(fleet.selected.speedKn) }}, {{ formatCourse(fleet.selected.course) }}</span>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chart {
  position: absolute;
  inset: 0 0 0 var(--v-layout-left, 0);
}

.chart__canvas {
  position: absolute;
  inset: 0;
}

.chart__canvas:focus-visible {
  outline: 3px solid rgb(var(--v-theme-secondary));
  outline-offset: -3px;
}

.callout {
  display: flex;
  flex-direction: column;
  padding: 4px 8px;
  border-left: 3px solid rgb(var(--v-theme-secondary));
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  font-size: 12px;
  line-height: 1.45;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
</style>
