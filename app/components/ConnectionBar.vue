<script setup lang="ts">
import { computed } from 'vue'
import type { StreamStatus } from '~/services/fleetStream'
import { formatTime } from '~/helpers/format'

const props = defineProps<{
  online: boolean
  stream: StreamStatus
  lastUpdate: number | null
  /** Zone changes that will be sent once the connection is back. */
  waitingCount: number
}>()

const live = computed(() => props.online && props.stream === 'live')

const headline = computed(() => {
  if (!props.online) return 'Offline'
  if (props.stream === 'live') return 'Live'
  return props.stream === 'connecting' ? 'Connecting' : 'Connection lost, retrying'
})

const detail = computed(() => {
  if (live.value) return null
  const parts = []
  if (props.lastUpdate) parts.push(`Positions from ${formatTime(props.lastUpdate)}.`)
  if (props.waitingCount > 0) {
    parts.push(`${props.waitingCount} zone ${props.waitingCount === 1 ? 'change' : 'changes'} waiting to be sent.`)
  }
  return parts.join(' ') || null
})
</script>

<template>
  <div
    class="connection"
    :class="{ 'connection--live': live }"
    role="status"
    data-cy="connection"
  >
    <span class="connection__headline">{{ headline }}</span>
    <span v-if="detail">{{ detail }}</span>
  </div>
</template>

<style scoped>
.connection {
  padding: 8px 16px;
  font-size: 13px;
  line-height: 1.5;
  background: rgb(var(--v-theme-secondary));
  color: rgb(var(--v-theme-on-secondary));
}

.connection--live {
  background: transparent;
  color: rgb(var(--v-theme-on-surface));
  padding-block: 0 10px;
}

.connection__headline {
  font-weight: 700;
  margin-right: 6px;
}

.connection--live .connection__headline::before {
  content: '';
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 8px;
  border-radius: 50%;
  background: #2f8f5b;
}
</style>
