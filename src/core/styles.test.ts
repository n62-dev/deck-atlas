import { describe, expect, it } from 'vitest'
import type { ArchetypeMix } from './records'
import { mainStyles, styleName } from './styles'

const mix = (aggro: number, control: number, combo: number, midrange: number): ArchetypeMix => ({ aggro, control, combo, midrange })

describe('the main style', () => {
  it('is the largest share', () => {
    expect(mainStyles(mix(10, 20, 60, 10))).toEqual(['combo'])
    expect(styleName(mix(10, 20, 60, 10))).toBe('Combo')
    expect(styleName(mix(0, 0, 0, 100))).toBe('Midrange')
  })

  it('is both archetypes on an exact tie, a hybrid', () => {
    expect(mainStyles(mix(40, 40, 10, 10))).toEqual(['aggro', 'control'])
    expect(styleName(mix(40, 40, 10, 10))).toBe('Aggro / Control')
    expect(mainStyles(mix(25, 25, 25, 25))).toEqual(['aggro', 'control', 'combo', 'midrange'])
  })

  it('is none without a style', () => {
    expect(mainStyles(null)).toEqual([])
    expect(styleName(null)).toBe('No style yet')
  })
})
