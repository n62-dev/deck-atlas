import { describe, expect, it } from 'vitest'
import type { ArchetypeMix } from './records'
import { leftToGive, mainStyles, NO_SHARES, stepShare, styleName, styleToSave } from './styles'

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

describe('entering the style', () => {
  it('gives and takes 5 points a step, and counts what is left', () => {
    let shares = stepShare(NO_SHARES, 'aggro', 1)
    shares = stepShare(shares, 'aggro', 1)
    shares = stepShare(shares, 'combo', 1)
    expect(shares).toEqual(mix(10, 0, 5, 0))
    expect(leftToGive(shares)).toBe(85)
    expect(stepShare(shares, 'aggro', -1)).toEqual(mix(5, 0, 5, 0))
  })

  it('stops at 0, and at 100 given', () => {
    expect(stepShare(NO_SHARES, 'control', -1)).toBe(NO_SHARES)
    const full = mix(60, 0, 0, 40)
    expect(stepShare(full, 'combo', 1)).toBe(full)
    expect(stepShare(mix(0, 0, 0, 95), 'midrange', 1)).toEqual(mix(0, 0, 0, 100))
    expect(stepShare(mix(0, 0, 0, 100), 'midrange', 1)).toEqual(mix(0, 0, 0, 100))
  })

  it('takes a smaller step where a style from the old page has shares like 33', () => {
    expect(stepShare(mix(33, 33, 0, 31), 'midrange', 1)).toEqual(mix(33, 33, 0, 34))
    expect(stepShare(mix(3, 33, 33, 31), 'aggro', -1)).toEqual(mix(0, 33, 33, 31))
  })

  it('saves all 100 given, or none as no style, and nothing in between', () => {
    expect(styleToSave(mix(60, 0, 0, 40))).toEqual(mix(60, 0, 0, 40))
    expect(styleToSave(NO_SHARES)).toBeNull()
    expect(styleToSave(mix(60, 0, 0, 20))).toBeUndefined()
  })
})
