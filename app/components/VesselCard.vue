<script setup lang="ts">
import { mdiClose, mdiCrosshairsGps } from '@mdi/js'
import { computed } from 'vue'
import { formatCoordinate } from '#shared/geo'
import type { Vessel, VesselState } from '#shared/schemas'
import { formatCourse, formatTime, statusLabels, typeLabels } from '~/utils/labels'

const props = defineProps<{
  vessel: Vessel
  state: VesselState | null
  /** Orders need a live link: queueing them would steer a ship on an outdated picture. */
  canCommand: boolean
  picking: boolean
  sending: boolean
}>()
defineEmits<{ close: [], locate: [], divert: [], cancel: [], resume: [] }>()

const facts = computed(() => {
  const { state, vessel } = props
  if (!state) return []
  return [
    ['Status', statusLabels[state.status]],
    ['Speed and course', `${state.speedKn.toFixed(1)} kn, ${formatCourse(state.course)}`],
    ['Position', `${formatCoordinate(state.position[1], 'lat')} ${formatCoordinate(state.position[0], 'lon')}`],
    ['Route', vessel.route],
    ['Length', `${vessel.lengthM} m`],
    ['Last report', formatTime(state.ts)],
  ]
})
</script>

<template>
  <section
    class="card"
    :aria-label="vessel.name"
    data-cy="vessel-card"
  >
    <header class="card__header">
      <div>
        <h2>{{ vessel.name }}</h2>
        <p>{{ typeLabels[vessel.type] }}, call sign {{ vessel.callsign }}</p>
      </div>
      <v-btn
        :icon="mdiCrosshairsGps"
        size="small"
        aria-label="Show on chart"
        @click="$emit('locate')"
      />
      <v-btn
        :icon="mdiClose"
        size="small"
        aria-label="Close"
        data-cy="close-card"
        @click="$emit('close')"
      />
    </header>

    <dl v-if="state">
      <div
        v-for="[label, value] in facts"
        :key="label"
      >
        <dt>{{ label }}</dt>
        <dd>{{ value }}</dd>
      </div>
    </dl>
    <p v-else>
      This ship has not reported a position yet.
    </p>

    <p
      v-if="picking"
      class="card__hint"
      data-cy="divert-hint"
    >
      Click the chart where the ship should go.
    </p>
    <p
      v-else-if="!canCommand"
      class="card__hint"
    >
      Orders can be sent once the connection is back.
    </p>

    <div class="card__actions">
      <v-btn
        v-if="picking"
        variant="outlined"
        @click="$emit('cancel')"
      >
        Cancel
      </v-btn>
      <v-btn
        v-else
        variant="flat"
        color="primary"
        :disabled="!canCommand || !state"
        :loading="sending"
        data-cy="divert"
        @click="$emit('divert')"
      >
        Divert
      </v-btn>
      <v-btn
        v-if="state && state.status !== 'underway' && !picking"
        variant="outlined"
        :disabled="!canCommand || sending"
        data-cy="resume"
        @click="$emit('resume')"
      >
        Resume route
      </v-btn>
    </div>
  </section>
</template>

<style scoped>
.card {
  width: 340px;
  max-width: 100%;
  padding: 14px 16px 16px;
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-theme-on-surface), 0.35);
  font-size: 14px;
}

.card__header {
  display: flex;
  align-items: flex-start;
  margin-right: -8px;
}

.card__header > div {
  flex: 1;
}

h2 {
  font-size: 18px;
  line-height: 1.3;
}

dl {
  margin: 12px 0 0;
}

dl div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 4px 0;
}

dt {
  opacity: 0.75;
}

dd {
  margin: 0;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.card__hint {
  margin-top: 10px;
  color: rgb(var(--v-theme-secondary));
}

.card__actions {
  display: flex;
  gap: 8px;
  margin-top: 14px;
}
</style>
