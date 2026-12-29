<script setup lang="ts">
import { mdiDeleteOutline, mdiVectorPolygon } from '@mdi/js'
import { ref } from 'vue'
import type { DisplayedZone } from '~/utils/pendingZones'

defineProps<{
  zones: DisplayedZone[]
  drawing: boolean
  /** A shape has been drawn and needs a name. */
  hasDraft: boolean
}>()
const emit = defineEmits<{
  draw: []
  cancel: []
  save: [name: string]
  delete: [id: string]
  show: [zone: DisplayedZone]
}>()

const name = ref('')

function save() {
  if (!name.value.trim()) return
  emit('save', name.value)
  name.value = ''
}
</script>

<template>
  <div class="zones">
    <form
      v-if="hasDraft"
      class="zones__form"
      @submit.prevent="save"
    >
      <v-text-field
        v-model="name"
        label="Zone name"
        maxlength="60"
        autofocus
        data-cy="zone-name"
      />
      <div class="zones__actions">
        <v-btn
          type="submit"
          variant="flat"
          color="primary"
          :disabled="!name.trim()"
          data-cy="save-zone"
        >
          Save zone
        </v-btn>
        <v-btn @click="emit('cancel')">
          Discard
        </v-btn>
      </div>
    </form>
    <div
      v-else-if="drawing"
      class="zones__form"
    >
      <p>Click the chart to place each corner. Double-click to finish.</p>
      <v-btn
        variant="outlined"
        class="mt-3"
        @click="emit('cancel')"
      >
        Cancel
      </v-btn>
    </div>
    <div
      v-else
      class="zones__form"
    >
      <v-btn
        variant="flat"
        color="primary"
        :prepend-icon="mdiVectorPolygon"
        data-cy="draw-zone"
        @click="emit('draw')"
      >
        Draw a zone
      </v-btn>
      <p
        v-if="zones.length === 0"
        class="mt-4"
      >
        Draw a zone to be told when a ship enters or leaves it.
      </p>
    </div>

    <ul>
      <li
        v-for="zone in zones"
        :key="zone.id"
        data-cy="zone"
      >
        <button
          type="button"
          class="zones__name"
          @click="emit('show', zone)"
        >
          {{ zone.name }}
          <small
            v-if="zone.pending"
            data-cy="zone-pending"
          >Not sent yet</small>
        </button>
        <v-btn
          :icon="mdiDeleteOutline"
          size="small"
          :aria-label="`Delete ${zone.name}`"
          data-cy="delete-zone"
          @click="emit('delete', zone.id)"
        />
      </li>
    </ul>
  </div>
</template>

<style scoped>
.zones {
  height: 100%;
  overflow-y: auto;
  font-size: 14px;
}

.zones__form {
  padding: 16px;
}

.zones__actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

ul {
  list-style: none;
  padding: 0;
}

li {
  display: flex;
  align-items: center;
  padding: 0 8px 0 16px;
  min-height: 48px;
}

.zones__name {
  flex: 1;
  align-self: stretch;
  text-align: left;
}

.zones__name:hover {
  text-decoration: underline;
}

small {
  display: block;
  font-size: 12px;
  color: rgb(var(--v-theme-secondary));
}
</style>
