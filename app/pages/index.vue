<script setup lang="ts">
import { mdiMenu, mdiWeatherNight, mdiWhiteBalanceSunny } from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { useDisplay, useTheme } from 'vuetify'
import type { LonLat } from '#shared/geo'
import { useLiveFleet } from '~/composables/useLiveFleet'
import { useVessels } from '~/composables/useVessels'
import { useZones } from '~/composables/useZones'
import { CommandTimeoutError } from '~/services/fleetStream'
import type { VesselOrder } from '~/services/fleetStream'
import type { OfflineDb } from '~/services/offlineDb'
import { useAlertsStore } from '~/stores/alerts'
import { useFleetStore } from '~/stores/fleet'
import { useInterfaceStore } from '~/stores/interface'
import { refusalLabels } from '~/utils/labels'
import { dayPalette, nightPalette } from '~/utils/palette'
import type { ZoneAlert } from '~/utils/zoneTransitions'

type Tab = 'fleet' | 'zones' | 'alerts'

const { public: { demo, repositoryUrl } } = useRuntimeConfig()
const fleet = useFleetStore()
const alertsStore = useAlertsStore()
const ui = useInterfaceStore()

const { vessels, byId, isError, refetch } = useVessels()
const { zones, waitingCount, createZone, deleteZone } = useZones()
const { send } = useLiveFleet(zones)

const theme = useTheme()
const { mobile } = useDisplay()
const night = computed(() => theme.global.current.value.dark)
const palette = computed(() => night.value ? nightPalette : dayPalette)

const tab = ref<Tab>('fleet')
const panelOpen = ref(!mobile.value)
const sending = ref(false)

const selectedVessel = computed(() => fleet.selectedId ? byId.value.get(fleet.selectedId) ?? null : null)
const canCommand = computed(() => ui.online && ui.stream === 'live')

watch([tab, () => alertsStore.unread], () => {
  if (tab.value === 'alerts') alertsStore.markRead()
})
// Picking a destination only makes sense for the ship it was started on.
watch(() => fleet.selectedId, () => ui.mode === 'divert' && ui.setMode('browse'))

function selectVessel(id: string) {
  fleet.select(id)
  locateSelected()
  if (mobile.value) panelOpen.value = false
}

function locateSelected() {
  if (fleet.selected) ui.focusOn([fleet.selected.position])
}

function showAlert(alert: ZoneAlert) {
  fleet.select(alert.vesselId)
  ui.focusOn([alert.position])
  if (mobile.value) panelOpen.value = false
}

function drawZone() {
  ui.setMode('draw-zone')
  if (mobile.value) panelOpen.value = false
}

function saveZone(name: string) {
  if (!ui.draftRing) return
  createZone(name, ui.draftRing)
  ui.draftRing = null
}

function cancelZone() {
  ui.draftRing = null
  ui.setMode('browse')
}

// The name field is in the panel: bring it back once the shape is drawn.
watch(() => ui.draftRing, (ring) => {
  if (ring) {
    tab.value = 'zones'
    panelOpen.value = true
  }
})

function divertTo(destination: LonLat) {
  ui.setMode('browse')
  return order({ type: 'divert', destination })
}

async function order(command: VesselOrder) {
  if (!fleet.selectedId) return
  sending.value = true
  try {
    const ack = await send(fleet.selectedId, command)
    if (!ack.accepted) ui.notify(refusalLabels[ack.reason ?? 'invalid-command'])
  }
  catch (error) {
    if (!(error instanceof CommandTimeoutError)) throw error
    ui.notify('The ship did not answer. Check the connection and send the order again.')
  }
  finally {
    sending.value = false
  }
}

function clearAlerts() {
  alertsStore.clear()
  void (useNuxtApp().$offlineDb as OfflineDb | null)?.clearAlerts()
}

const notice = computed({
  get: () => ui.notice !== null,
  set: (open) => {
    if (!open) ui.notice = null
  },
})
</script>

<template>
  <v-app>
    <v-navigation-drawer
      v-model="panelOpen"
      width="340"
      :permanent="!mobile"
      :temporary="mobile"
    >
      <div class="panel">
        <header class="panel__header">
          <h1>Vigie</h1>
          <v-btn
            :icon="night ? mdiWhiteBalanceSunny : mdiWeatherNight"
            size="small"
            :aria-label="night ? 'Day colours' : 'Night colours'"
            data-cy="theme"
            @click="theme.change(night ? 'day' : 'night')"
          />
        </header>
        <ConnectionBar
          :online="ui.online"
          :stream="ui.stream"
          :last-update="fleet.lastUpdate"
          :waiting-count="waitingCount"
        />

        <v-tabs
          v-model="tab"
          class="flex-0-0"
          grow
          density="compact"
          color="secondary"
        >
          <v-tab
            value="fleet"
            data-cy="tab-fleet"
          >
            Fleet
          </v-tab>
          <v-tab
            value="zones"
            data-cy="tab-zones"
          >
            Zones
          </v-tab>
          <v-tab
            value="alerts"
            data-cy="tab-alerts"
          >
            Alerts
            <span
              v-if="alertsStore.unread"
              class="panel__unread"
            >{{ alertsStore.unread }}</span>
          </v-tab>
        </v-tabs>

        <p
          v-if="demo"
          class="panel__demo"
          data-cy="demo-note"
        >
          Online demo: the ships, the MQTT broker and the API are simulated in this tab.
          <a
            v-if="repositoryUrl"
            :href="repositoryUrl"
            target="_blank"
            rel="noopener"
          >See the code</a>
        </p>

        <div class="panel__body">
          <template v-if="tab === 'fleet'">
            <div
              v-if="isError && vessels.length === 0"
              class="pa-4"
            >
              <p>The list of ships could not be loaded.</p>
              <v-btn
                variant="outlined"
                class="mt-3"
                @click="refetch()"
              >
                Try again
              </v-btn>
            </div>
            <FleetList
              v-else
              :vessels="vessels"
              :states="fleet.states"
              :selected-id="fleet.selectedId"
              :colors="palette.vessels"
              @select="selectVessel"
            />
          </template>
          <ZonePanel
            v-else-if="tab === 'zones'"
            :zones="zones"
            :drawing="ui.mode === 'draw-zone'"
            :has-draft="ui.draftRing !== null"
            @draw="drawZone"
            @cancel="cancelZone"
            @save="saveZone"
            @delete="deleteZone"
            @show="ui.focusOn($event.ring)"
          />
          <AlertList
            v-else
            :alerts="alertsStore.alerts"
            :vessels="byId"
            @show="showAlert"
            @clear="clearAlerts"
          />
        </div>
      </div>
    </v-navigation-drawer>

    <v-main class="main">
      <FleetChart
        :vessels="byId"
        :zones="zones"
        :night="night"
        @destination="divertTo"
      />

      <v-btn
        v-if="mobile"
        class="main__menu"
        variant="flat"
        color="surface"
        :prepend-icon="mdiMenu"
        data-cy="open-panel"
        @click="panelOpen = true"
      >
        {{ canCommand ? 'Fleet' : 'Offline' }}
      </v-btn>

      <VesselCard
        v-if="selectedVessel"
        class="main__card"
        :vessel="selectedVessel"
        :state="fleet.selected"
        :can-command="canCommand"
        :picking="ui.mode === 'divert'"
        :sending="sending"
        @close="fleet.select(null)"
        @locate="locateSelected"
        @divert="ui.setMode('divert')"
        @cancel="ui.setMode('browse')"
        @resume="order({ type: 'resume' })"
      />
    </v-main>

    <v-snackbar
      v-model="notice"
      :timeout="6000"
      data-cy="notice"
    >
      {{ ui.notice }}
    </v-snackbar>
  </v-app>
</template>

<style scoped>
.panel {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 8px 4px 16px;
}

h1 {
  font-size: 24px;
  line-height: 1.2;
}

.panel__body {
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.15);
  flex: 1;
  min-height: 0;
}

.panel__demo {
  order: 1;
  padding: 10px 16px;
  border-top: 1px solid rgba(var(--v-theme-on-surface), 0.15);
  font-size: 12px;
  line-height: 1.5;
}

.panel__demo a {
  color: rgb(var(--v-theme-secondary));
}

.panel__unread {
  margin-left: 6px;
  padding: 0 6px;
  border-radius: 9px;
  font-size: 12px;
  line-height: 18px;
  background: rgb(var(--v-theme-secondary));
  color: rgb(var(--v-theme-on-secondary));
}

.main {
  position: relative;
  height: 100dvh;
}

.main__menu {
  position: absolute;
  top: 12px;
  right: 12px;
}

.main__card {
  position: absolute;
  right: 16px;
  bottom: 16px;
}

@media (max-width: 600px) {
  .main__card {
    right: 8px;
    left: 8px;
    bottom: 8px;
    width: auto;
  }
}
</style>
