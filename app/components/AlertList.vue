<script setup lang="ts">
import type { Vessel } from '#shared/schemas'
import { formatTime } from '~/helpers/format'
import type { ZoneAlert } from '~/utils/zoneTransitions'

defineProps<{ alerts: ZoneAlert[], vessels: ReadonlyMap<string, Vessel> }>()
defineEmits<{ show: [alert: ZoneAlert], clear: [] }>()
</script>

<template>
  <div class="alerts">
    <p
      v-if="alerts.length === 0"
      class="alerts__empty"
    >
      Nothing yet. Ships crossing the edge of a zone will be listed here.
    </p>
    <template v-else>
      <v-btn
        class="ma-2"
        size="small"
        @click="$emit('clear')"
      >
        Clear alerts
      </v-btn>
      <ul>
        <li
          v-for="alert in alerts"
          :key="alert.id"
        >
          <button
            type="button"
            data-cy="alert"
            @click="$emit('show', alert)"
          >
            <time :datetime="new Date(alert.at).toISOString()">{{ formatTime(alert.at) }}</time>
            <span><strong>{{ vessels.get(alert.vesselId)?.name ?? alert.vesselId }}</strong>
              {{ alert.kind }} {{ alert.zoneName }}</span>
          </button>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.alerts {
  height: 100%;
  overflow-y: auto;
  font-size: 14px;
}

.alerts__empty {
  padding: 16px;
}

ul {
  list-style: none;
  padding: 0;
}

button:not(.v-btn) {
  display: flex;
  gap: 12px;
  width: 100%;
  padding: 10px 16px;
  text-align: left;
  line-height: 1.4;
}

button:not(.v-btn):hover {
  background: rgba(var(--v-theme-on-surface), 0.05);
}

time {
  flex: none;
  font-size: 13px;
  opacity: 0.75;
  font-variant-numeric: tabular-nums;
}
</style>
