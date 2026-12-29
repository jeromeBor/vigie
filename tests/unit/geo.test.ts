import { describe, expect, it } from 'vitest'
import { bearing, distanceNm, formatCoordinate, isInsideRing, legCrossesRing, stepTowards } from '#shared/geo'
import { square } from '../support/factories'

describe('distance and bearing', () => {
  it('measures one degree of latitude as about 60 nautical miles', () => {
    expect(distanceNm([5, 41], [5, 42])).toBeCloseTo(60, 0)
  })

  it.each([
    ['north', [5, 42], 0],
    ['east', [6, 41], 90],
    ['south', [5, 40], 180],
    ['west', [4, 41], 270],
  ] as const)('points %s', (_, to, expected) => {
    expect(Math.abs(bearing([5, 41], [...to]) - expected)).toBeLessThan(1)
  })
})

describe('stepTowards', () => {
  it('stops at the target instead of overshooting', () => {
    expect(stepTowards([5, 41], [5, 41.1], 1000)).toEqual([5, 41.1])
  })

  it('covers the requested distance', () => {
    expect(distanceNm([5, 41], stepTowards([5, 41], [6, 42], 10))).toBeCloseTo(10, 1)
  })

  it('stays put when already there', () => {
    expect(stepTowards([5, 41], [5, 41], 10)).toEqual([5, 41])
  })
})

describe('isInsideRing', () => {
  it('tells inside from outside', () => {
    expect(isInsideRing([5, 41], square)).toBe(true)
    expect(isInsideRing([7, 41], square)).toBe(false)
  })

  it('handles concave shapes', () => {
    // A "U": the notch is outside even though it is within the bounding box.
    expect(isInsideRing([5, 42], [[4, 40], [6, 40], [6, 43], [5.5, 43], [5.5, 41], [4.5, 41], [4.5, 43], [4, 43]])).toBe(false)
  })

  it('gives the same answer for open and closed rings', () => {
    expect(isInsideRing([5, 41], [...square, square[0]!])).toBe(true)
  })
})

describe('legCrossesRing', () => {
  it('detects a leg passing straight through', () => {
    expect(legCrossesRing([3, 41], [7, 41], square)).toBe(true)
  })

  it('detects a leg that ends inside', () => {
    expect(legCrossesRing([3, 41], [5, 41], square)).toBe(true)
  })

  it('lets a leg pass alongside', () => {
    expect(legCrossesRing([3, 39], [7, 39], square)).toBe(false)
  })
})

describe('formatCoordinate', () => {
  it('writes degrees and decimal minutes', () => {
    expect(formatCoordinate(41.5, 'lat')).toBe('41°30.0′N')
    expect(formatCoordinate(-0.35, 'lon')).toBe('000°21.0′W')
  })

  it('carries over instead of showing 60 minutes', () => {
    expect(formatCoordinate(41.9999, 'lat')).toBe('42°00.0′N')
  })
})
