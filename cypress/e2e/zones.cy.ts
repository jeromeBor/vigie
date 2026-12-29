describe('watched zones', () => {
  beforeEach(() => {
    cy.openChart()
  })

  it('saves a drawn zone and raises an alert when a ship enters it', () => {
    cy.shipReports()
    cy.cy('chart').should('have.attr', 'data-vessel-count', '1')
    cy.drawZone('Reserve')
    cy.cy('zone').should('contain.text', 'Reserve')
    cy.cy('zone-pending').should('not.exist')

    cy.shipReports({ position: [6.9, 41] })
    cy.cy('tab-alerts').should('contain.text', '1').click()
    cy.cy('alert').should('contain.text', 'Bright Petrel').and('contain.text', 'entered Reserve')
  })

  it('deletes a zone', () => {
    cy.drawZone('Reserve')
    cy.cy('delete-zone').click()
    cy.cy('zone').should('not.exist')
    cy.request('/api/zones').its('body').should('be.empty')
  })

  it('keeps a zone drawn offline and sends it once back online', () => {
    cy.setOnline(false)
    cy.cy('connection').should('contain.text', 'Offline')

    cy.drawZone('Drawn at sea')
    cy.cy('zone-pending').should('be.visible')
    cy.cy('connection').should('contain.text', '1 zone change waiting')
    cy.request('/api/zones').its('body').should('be.empty')

    cy.setOnline(true)
    cy.cy('zone-pending').should('not.exist')
    cy.request('/api/zones').its('body.0.name').should('eq', 'Drawn at sea')
  })
})
