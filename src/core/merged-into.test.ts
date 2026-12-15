import { describe, expect, it } from 'vitest'
import { mergeFinder } from './merged-into'

/** Merges written as "a>b": a was merged into b. */
function finder(...merges: string[]) {
  return mergeFinder(merges.map(merge => {
    const [id, mergedInto] = merge.split('>')
    return { id, mergedInto: mergedInto || null }
  }))
}

describe('following merges', () => {
  it('ends at the record that was not merged', () => {
    const find = finder('a>b', 'b>c', 'c>')
    expect(['a', 'b', 'c'].map(find)).toEqual(['c', 'c', 'c'])
  })

  it('keeps an id it does not know', () => {
    expect(finder()('x')).toBe('x')
    expect(finder('a>x')('a')).toBe('x')
  })

  it('example 11: opposite merges keep the smallest id in the circle', () => {
    const find = finder('x>y', 'y>x')
    expect(['x', 'y'].map(find)).toEqual(['x', 'x'])
  })

  it('handles a longer circle, a way into it, and a record merged into itself', () => {
    const find = finder('c>b', 'b>d', 'd>c', 'a>c', 'e>e')
    expect(['a', 'b', 'c', 'd', 'e'].map(find)).toEqual(['b', 'b', 'b', 'b', 'e'])
  })
})
