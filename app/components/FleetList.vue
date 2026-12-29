<script setup lang="ts">
import { mdiMagnify } from '@mdi/js'
import { computed, ref } from 'vue'
import type { Vessel, VesselState, VesselType } from '#shared/schemas'
import { vesselTypes } from '#shared/schemas'
import { formatSpeed } from '~/helpers/format'
import { typeLabels } from '~/utils/labels'
import type { ChartPalette } from '~/utils/palette'

const props = defineProps<{
  vessels: Vessel[]
  states: ReadonlyMap<string, VesselState>
  selectedId: string | null
  colors: ChartPalette['vessels']
}>()
const emit = defineEmits<{ select: [id: string] }>()

const search = ref('')
const types = ref<VesselType[]>([])

const matches = computed(() => {
  const term = search.value.trim().toLowerCase()
  return props.vessels
    .filter(vessel => types.value.length === 0 || types.value.includes(vessel.type))
    .filter(({ name, callsign }) => !term || name.toLowerCase().includes(term) || callsign.toLowerCase().includes(term))
    .toSorted((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
})

function speedOf(id: string) {
  const state = props.states.get(id)
  if (!state) return 'No position'
  return state.status === 'holding' ? 'Holding' : formatSpeed(state.speedKn)
}
</script>

<template>
  <div class="fleet">
    <div class="fleet__filters">
      <v-text-field
        v-model="search"
        label="Name or call sign"
        :prepend-inner-icon="mdiMagnify"
        clearable
        data-cy="search"
        @click:clear="search = ''"
      />
      <v-chip-group
        v-model="types"
        multiple
        column
        aria-label="Ship types"
      >
        <v-chip
          v-for="type in vesselTypes"
          :key="type"
          :value="type"
          size="small"
          filter
          :data-cy="`filter-${type}`"
        >
          <span
            class="fleet__mark mr-2"
            :style="{ background: colors[type] }"
          />
          {{ typeLabels[type] }}
        </v-chip>
      </v-chip-group>
    </div>

    <p
      v-if="matches.length === 0"
      class="fleet__empty"
    >
      No ship matches. Try another name or clear the type filter.
    </p>
    <v-virtual-scroll
      v-else
      class="fleet__rows"
      :items="matches"
      :item-height="52"
      item-key="id"
    >
      <template #default="{ item }">
        <button
          type="button"
          class="row"
          :class="{ 'row--selected': item.id === selectedId }"
          :aria-pressed="item.id === selectedId"
          data-cy="vessel-row"
          @click="emit('select', item.id)"
        >
          <span
            class="fleet__mark"
            :style="{ background: colors[item.type] }"
          />
          <span class="row__name">{{ item.name }}<small>{{ item.route }}</small></span>
          <span class="row__speed">{{ speedOf(item.id) }}</span>
        </button>
      </template>
    </v-virtual-scroll>
  </div>
</template>

<style scoped>
.fleet {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.fleet__filters {
  padding: 16px 16px 4px;
}

.fleet__rows {
  flex: 1;
  min-height: 0;
}

.fleet__empty {
  padding: 16px;
}

/* Same pointed shape as on the chart. */
.fleet__mark {
  flex: none;
  width: 9px;
  height: 14px;
  clip-path: polygon(50% 0, 100% 100%, 0 100%);
}

.row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  height: 52px;
  padding: 0 16px;
  text-align: left;
  border-left: 3px solid transparent;
}

.row:hover {
  background: rgba(var(--v-theme-on-surface), 0.05);
}

.row:focus-visible {
  outline: 2px solid rgb(var(--v-theme-secondary));
  outline-offset: -2px;
}

.row--selected {
  border-left-color: rgb(var(--v-theme-secondary));
  background: rgba(var(--v-theme-secondary), 0.08);
}

.row__name {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  line-height: 1.3;
}

.row__name small {
  display: block;
  font-size: 12px;
  opacity: 0.75;
}

.row__speed {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
</style>
