describe('live chart', () => {
  beforeEach(() => {
    cy.openChart()
    cy.shipReports()
    cy.cy('chart').should('have.attr', 'data-vessel-count', '1')
  })

  it('selects a ship from the chart and follows it as messages arrive', () => {
    cy.clickChart(0, 0)
    cy.cy('vessel-card').should('contain.text', 'Bright Petrel').and('contain.text', '14.0 kn')

    cy.cy('callout').then(($before) => {
      const { left } = $before[0]!.getBoundingClientRect()
      cy.shipReports({ position: [7, 41], speedKn: 16.5 })
      cy.cy('vessel-card').should('contain.text', '16.5 kn')
      cy.cy('callout').should(($after) => {
        expect($after[0]!.getBoundingClientRect().left).to.be.greaterThan(left + 20)
      })
    })
  })

  it('sends an order and shows the new course', () => {
    cy.clickChart(0, 0)
    cy.cy('divert').click()
    cy.clickChart(120, 0)

    cy.nextOrder().then((order) => {
      if (order.type !== 'divert') throw new Error(`Unexpected order: ${order.type}`)
      expect(order.destination[0]).to.be.greaterThan(6)
      cy.shipAnswers({ requestId: order.requestId, accepted: true })
      cy.shipReports({ status: 'diverted', destination: order.destination })
    })
    cy.cy('vessel-card').should('contain.text', 'Diverted')
    cy.cy('resume').should('be.visible')
  })

  it('explains why an order was refused', () => {
    cy.clickChart(0, 0)
    cy.cy('divert').click()
    cy.clickChart(120, 0)
    cy.nextOrder().then(({ requestId }) => {
      cy.shipAnswers({ requestId, accepted: false, reason: 'crosses-land' })
    })
    cy.contains('That course crosses land').should('be.visible')
  })
})

describe('fleet list', () => {
  it('filters by name and selects from the keyboard', () => {
    cy.openChart()
    cy.cy('search').find('input').type('bright petrel')
    cy.cy('vessel-row').should('have.length', 1).focus()
    cy.cy('vessel-row').type('{enter}')
    cy.cy('vessel-card').should('contain.text', 'Bright Petrel')
  })
})
