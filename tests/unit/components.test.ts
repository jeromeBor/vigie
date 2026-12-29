import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg'
import ConnectionBar from '~/components/ConnectionBar.vue'
import FleetList from '~/components/FleetList.vue'
import VesselCard from '~/components/VesselCard.vue'
import ZonePanel from '~/components/ZonePanel.vue'
import { dayPalette } from '~/utils/palette'
import { aState, aVessel, aZone } from '../support/factories'

const vuetify = createVuetify({ components, icons: { defaultSet: 'mdi', aliases, sets: { mdi } } })
const global = {
  plugins: [vuetify],
  // happy-dom has no layout, so nothing would be "visible" in a virtual list.
  stubs: { VVirtualScroll: { props: ['items'], template: '<div><slot v-for="item in items" :item="item" /></div>' } },
}

describe('ConnectionBar', () => {
  const base = { online: true, stream: 'live' as const, lastUpdate: 1000, waitingCount: 0 }

  it('stays brief when all is well', () => {
    expect(mount(ConnectionBar, { props: base }).text()).toBe('Live')
  })

  it('says what is outdated and what is waiting when offline', () => {
    const text = mount(ConnectionBar, { props: { ...base, online: false, waitingCount: 2 } }).text()
    expect(text).toContain('Offline')
    expect(text).toContain('Positions from')
    expect(text).toContain('2 zone changes waiting')
  })
})

describe('FleetList', () => {
  const props = {
    vessels: [aVessel({ id: 'b', name: 'Swift Tern', type: 'tanker' }), aVessel({ id: 'a', name: 'Blue Anchor' })],
    states: new Map([['a', aState({ id: 'a' })]]),
    selectedId: null,
    colors: dayPalette.vessels,
  }
  const rows = (wrapper: ReturnType<typeof mount>) => wrapper.findAll('[data-cy=vessel-row]').map(row => row.text())

  it('sorts by name and shows live speed', () => {
    const [first, second] = rows(mount(FleetList, { props, global }))
    expect(first).toMatch(/Blue Anchor.*14.0 kn/)
    expect(second).toMatch(/Swift Tern.*No position/)
  })

  it('searches by name', async () => {
    const wrapper = mount(FleetList, { props, global })
    await wrapper.find('input').setValue('tern')
    expect(rows(wrapper)).toHaveLength(1)
    await wrapper.find('input').setValue('zzz')
    expect(wrapper.text()).toContain('No ship matches')
  })

  it('announces the chosen ship', async () => {
    const wrapper = mount(FleetList, { props, global })
    await wrapper.find('[data-cy=vessel-row]').trigger('click')
    expect(wrapper.emitted('select')).toEqual([['a']])
  })
})

describe('VesselCard', () => {
  const props = { vessel: aVessel(), state: aState(), canCommand: true, picking: false, sending: false }

  it('does not allow orders without a live link', () => {
    const wrapper = mount(VesselCard, { props: { ...props, canCommand: false }, global })
    expect(wrapper.find('[data-cy=divert]').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('once the connection is back')
  })

  it('offers to resume only when off route', async () => {
    const wrapper = mount(VesselCard, { props, global })
    expect(wrapper.find('[data-cy=resume]').exists()).toBe(false)
    await wrapper.setProps({ state: aState({ status: 'holding' }) })
    expect(wrapper.find('[data-cy=resume]').exists()).toBe(true)
  })
})

describe('ZonePanel', () => {
  it('requires a name before saving a drawn zone', async () => {
    const wrapper = mount(ZonePanel, { props: { zones: [], drawing: false, hasDraft: true }, global })
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('save')).toBeUndefined()
    await wrapper.find('input').setValue('Reserve')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.emitted('save')).toEqual([['Reserve']])
  })

  it('marks zones the server does not have yet', () => {
    const wrapper = mount(ZonePanel, {
      props: { zones: [{ ...aZone(), pending: true }], drawing: false, hasDraft: false },
      global,
    })
    expect(wrapper.find('[data-cy=zone-pending]').exists()).toBe(true)
  })
})
