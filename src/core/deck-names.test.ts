import { expect, it } from 'vitest'
import { commanderNamesOf, deckName, shortNameOf } from './deck-names'

it('shows the short name, or the commander if there is none', () => {
  expect(deckName({ label: 'Atraxa', commander: "Atraxa, Praetors' Voice" })).toBe('Atraxa')
  expect(deckName({ label: '', commander: "Atraxa, Praetors' Voice" })).toBe("Atraxa, Praetors' Voice")
})

it('starts a short name from the commander, with both when there are two', () => {
  expect(shortNameOf("Atraxa, Praetors' Voice")).toBe('Atraxa')
  expect(shortNameOf('Rust Choir')).toBe('Rust Choir')
  expect(shortNameOf('Thrasios, Triton Hero', 'Tymna the Weaver')).toBe('Thrasios + Tymna the Weaver')
  expect(shortNameOf('A'.repeat(60))).toHaveLength(40)
})

it('names the commanders of a deck by first name, one or two', () => {
  expect(commanderNamesOf({ commander: 'Thrasios, Triton Hero', secondCommander: 'Tymna the Weaver' })).toEqual(['Thrasios', 'Tymna the Weaver'])
  expect(commanderNamesOf({ commander: "Atraxa, Praetors' Voice", secondCommander: '' })).toEqual(['Atraxa'])
})
