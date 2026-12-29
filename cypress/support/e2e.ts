import type { CommandAck, VesselCommand, VesselState, Zone } from '../../shared/schemas.ts'

/** The first ship of the generated fleet: "Bright Petrel", a cargo. */
export const SHIP = 'v0001'

/** The chart opens centred here. */
const CENTRE: [number, number] = [6, 41]

let clock = Date.now()

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      cy(name: string): Chainable<JQuery<HTMLElement>>
      openChart(): Chainable<void>
      shipReports(changes?: Partial<VesselState>): Chainable<unknown>
      nextOrder(): Chainable<VesselCommand>
      shipAnswers(ack: CommandAck): Chainable<unknown>
      clickChart(dx: number, dy: number): Chainable<JQuery<HTMLElement>>
      drawZone(name: string): Chainable<void>
      setOnline(online: boolean): Chainable<void>
    }
  }
}

Cypress.Commands.add('cy', name => cy.get(`[data-cy=${name}]`))

/** Starts from nothing: no zone on the server, no data left in the browser. */
Cypress.Commands.add('openChart', () => {
  cy.request<Zone[]>('/api/zones').then(({ body }) => {
    for (const { id } of body) cy.request('DELETE', `/api/zones/${id}`)
  })
  cy.visit('/', { onBeforeLoad: win => void win.indexedDB.deleteDatabase('vigie') })
  cy.cy('connection').should('contain.text', 'Live')
  cy.cy('vessel-row').should('have.length.at.least', 1)
})

/** Publishes a position on the real broker. By default the ship sits at the centre of the chart. */
Cypress.Commands.add('shipReports', (changes = {}) => {
  clock = Math.max(clock + 1000, Date.now())
  return cy.task('mqtt:state', {
    id: SHIP, position: CENTRE, course: 90, speedKn: 14, status: 'underway', destination: null, ts: clock, ...changes,
  })
})

Cypress.Commands.add('nextOrder', () => cy.task<VesselCommand>('mqtt:command', SHIP))
Cypress.Commands.add('shipAnswers', ack => cy.task('mqtt:ack', { vesselId: SHIP, ack }))

/** Clicks the canvas, in pixels from its centre. */
Cypress.Commands.add('clickChart', (dx, dy) => cy.cy('chart').then(($chart) => {
  const { width, height } = $chart[0]!.getBoundingClientRect()
  return cy.wrap($chart, { log: false }).click(width / 2 + dx, height / 2 + dy)
}))

/** A triangle east of the centre, which a ship can sail into. */
Cypress.Commands.add('drawZone', (name) => {
  cy.cy('tab-zones').click()
  cy.cy('draw-zone').click()
  // OpenLayers reads two quick clicks as a double click, hence the pauses.
  cy.clickChart(60, -90)
  // eslint-disable-next-line cypress/no-unnecessary-waiting
  cy.wait(350)
  cy.clickChart(220, 0)
  // eslint-disable-next-line cypress/no-unnecessary-waiting
  cy.wait(350)
  cy.clickChart(60, 90)
  // eslint-disable-next-line cypress/no-unnecessary-waiting
  cy.wait(350)
  // Clicking the first corner closes the shape.
  cy.clickChart(60, -90)
  cy.cy('zone-name').find('input').type(name)
  cy.cy('save-zone').click()
})

/** What the app can observe of a lost connection: the browser's flag and its event. */
Cypress.Commands.add('setOnline', (online) => {
  cy.window().then((win) => {
    Object.defineProperty(win.navigator, 'onLine', { configurable: true, get: () => online })
    win.dispatchEvent(new Event(online ? 'online' : 'offline'))
  })
})
