import { describe, expect, it } from 'vitest'
import { plain, sameName } from './names'

describe('names', () => {
  it('compare whatever the case, the accents, the apostrophe and the spaces', () => {
    expect(sameName('Jötun Grunt', 'jotun grunt')).toBe(true)
    expect(sameName("Atraxa, Praetors' Voice", 'atraxa,  praetors’ voice ')).toBe(true)
    expect(sameName('Anna', 'Ana')).toBe(false)
  })

  it('search the same way', () => {
    expect(plain("Atraxa, Praetors' Voice").includes(plain('praetors’'))).toBe(true)
    expect(plain('Jötun').includes(plain('jotun'))).toBe(true)
  })
})
