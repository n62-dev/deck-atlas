import { describe, expect, it } from 'vitest'
import { directionOf, stepOf } from './swipe'

describe('directionOf', () => {
  it('waits for the first few pixels', () => {
    expect(directionOf(0, 0)).toBeNull()
    expect(directionOf(6, 6)).toBeNull()
    expect(directionOf(-9, 0)).toBeNull()
  })

  it('is sideways when the finger went more across than down, either way', () => {
    expect(directionOf(12, 3)).toBe('sideways')
    expect(directionOf(-12, -11)).toBe('sideways')
  })

  it('scrolls when the move is mostly vertical, and on a tie', () => {
    expect(directionOf(3, 12)).toBe('scroll')
    expect(directionOf(-8, -14)).toBe('scroll')
    expect(directionOf(10, 10)).toBe('scroll')
  })
})

describe('stepOf', () => {
  it('goes on after a quarter of the width: to the next view with the finger going left', () => {
    expect(stepOf(-110, 400, 1000)).toBe(1)
    expect(stepOf(110, 400, 1000)).toBe(-1)
  })

  it('snaps back after a short slow move', () => {
    expect(stepOf(-90, 400, 1000)).toBe(0)
    expect(stepOf(60, 400, 400)).toBe(0)
  })

  it('goes on after a quick flick', () => {
    expect(stepOf(-40, 400, 150)).toBe(1)
    expect(stepOf(40, 400, 150)).toBe(-1)
    expect(stepOf(-20, 400, 100)).toBe(0)
  })
})
