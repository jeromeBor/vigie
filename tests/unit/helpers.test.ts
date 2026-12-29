import { describe, expect, it } from 'vitest'
import { formatCourse, formatPosition, formatSpeed } from '~/helpers/format'
import { wasRefused } from '~/helpers/http'
import { projectAll, unproject } from '~/helpers/projection'

describe('format', () => {
  it('writes values the way a chart does', () => {
    expect(formatCourse(7.4)).toBe('007°')
    expect(formatCourse(359.8)).toBe('000°')
    expect(formatSpeed(14)).toBe('14.0 kn')
    expect(formatPosition([5.5, 41.5])).toBe('41°30.0′N 005°30.0′E')
  })
})

describe('wasRefused', () => {
  it('tells a refusal from a connection problem', () => {
    expect(wasRefused({ statusCode: 400 })).toBe(true)
    expect(wasRefused({ statusCode: 503 })).toBe(false)
    expect(wasRefused(new TypeError('network'))).toBe(false)
    expect(wasRefused(null)).toBe(false)
  })
})

describe('projection', () => {
  it('comes back to the same point', () => {
    const [lon, lat] = unproject(projectAll([[6, 41]])[0]!)
    expect(lon).toBeCloseTo(6)
    expect(lat).toBeCloseTo(41)
  })
})
