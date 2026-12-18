import { describe, expect, it } from 'vitest'
import { changes, deckLink, deckValues, sameDeck } from './deck-form'
import { allows } from './fields'
import type { DeckRecord, PlayerRecord } from './records'

const player = (id: string, rest: Partial<PlayerRecord> = {}) =>
  ({ id, name: id, phones: { phone: true }, deletedAt: null, mergedInto: null, ...rest }) as PlayerRecord
const deck = (id: string, owner: string, commander: string, rest: Partial<DeckRecord> = {}) =>
  ({ id, player: owner, commander, secondCommander: '', label: '', bracket: null, mix: null, deckUrl: '', description: '', deletedAt: null, mergedInto: null, ...rest }) as DeckRecord

const players = [player('players/wren'), player('players/tobin'), player('players/old-wren', { mergedInto: 'players/wren' })]

describe('the same owner and commander', () => {
  const decks = [
    deck('decks/krenko', 'players/wren', 'Krenko, Mob Boss'),
    deck('decks/atraxa', 'players/old-wren', 'Atraxa, Praetors’ Voice'),
    deck('decks/gone', 'players/tobin', 'Kess, Dissident Mage', { deletedAt: 5 }),
    deck('decks/copy', 'players/tobin', 'Edgar Markov', { mergedInto: 'decks/krenko' }),
  ]
  const same = (owner: string, commander: string) => sameDeck(decks, players, owner, commander)?.id ?? null

  it('finds the deck whatever the case, accents, apostrophe and spaces', () => {
    expect(same('players/wren', '  krenko,  MOB boss ')).toBe('decks/krenko')
    expect(same('players/wren', "Atraxa, Praetors' Voice")).toBe('decks/atraxa')
    expect(same('players/wren', 'Krénko, Mob Boss')).toBe('decks/krenko')
  })

  it('counts a merged owner as the one they were merged into', () => {
    expect(same('players/old-wren', 'Krenko, Mob Boss')).toBe('decks/krenko')
  })

  it('finds nothing for another owner, another commander, a deleted or merged deck, or no commander', () => {
    expect(same('players/tobin', 'Krenko, Mob Boss')).toBeNull()
    expect(same('players/wren', 'Krenko, Tin Street Kingpin')).toBeNull()
    expect(same('players/tobin', 'Kess, Dissident Mage')).toBeNull()
    expect(same('players/tobin', 'Edgar Markov')).toBeNull()
    expect(same('players/wren', ' ')).toBeNull()
  })
})

describe('the link', () => {
  it('adds https:// when it was left out, and keeps http and https', () => {
    expect(deckLink(' moxfield.com/decks/aT4xa ')).toBe('https://moxfield.com/decks/aT4xa')
    expect(deckLink('https://archidekt.com/decks/1')).toBe('https://archidekt.com/decks/1')
    expect(deckLink('http://example.com/list')).toBe('http://example.com/list')
  })

  it('may stay empty', () => {
    expect(deckLink('  ')).toBe('')
  })

  it('writes the scheme in lower case', () => {
    expect(deckLink('HTTPS://moxfield.com/decks/aT4xa')).toBe('https://moxfield.com/decks/aT4xa')
    expect(deckLink('Http://example.com/List')).toBe('http://example.com/List')
  })

  it('gives only links that a deck can keep', () => {
    const typed = [' moxfield.com/x ', 'HTTPS://moxfield.com/x', 'Https://a.b', 'http://example.com/list', '', 'archidekt.com/decks/1#top', 'mailto:a@b.c', 'https://..']
    for (const text of typed) {
      const link = deckLink(text)
      if (link !== null) expect(allows('decks', 'deckUrl', link), `${text} gives ${link}`).toBe(true)
    }
  })

  it('refuses what is no web address', () => {
    expect(deckLink('my deck')).toBeNull()
    expect(deckLink('moxfield')).toBeNull()
    expect(deckLink('javascript:alert(1)')).toBeNull()
    expect(deckLink('https://')).toBeNull()
  })
})

describe('what is saved', () => {
  const form = { player: 'players/wren', commander: ' Thrasios, Triton Hero ', secondCommander: ' Tymna the Weaver ', label: ' Pod ', bracket: 4, mix: null, link: 'moxfield.com/x',
    description: '  Wins with a big Pod turn.\n ' }

  it('is trimmed, and the link starts with https://', () => {
    expect(deckValues(form)).toEqual({
      player: 'players/wren', commander: 'Thrasios, Triton Hero', secondCommander: 'Tymna the Weaver', label: 'Pod', bracket: 4, mix: null, deckUrl: 'https://moxfield.com/x',
      description: 'Wins with a big Pod turn.',
    })
  })

  it('keeps a description of only spaces as none, and changes it only when it differs', () => {
    const before = deck('decks/krenko', 'players/wren', 'Krenko, Mob Boss', { description: 'Goblins.' })
    const typed = { player: 'players/wren', commander: 'Krenko, Mob Boss', secondCommander: '', label: '', bracket: null, mix: null, link: '' }
    expect(deckValues({ ...typed, description: ' \n ' }).description).toBe('')
    expect(changes(before, deckValues({ ...typed, description: ' Goblins. ' }))).toEqual({})
    expect(changes(before, deckValues({ ...typed, description: 'More goblins.' }))).toEqual({ description: 'More goblins.' })
    expect(changes(before, deckValues({ ...typed, description: '' }))).toEqual({ description: '' })
    // Up to 300 characters; the field stops there, and a phone refuses a longer one.
    expect(allows('decks', 'description', 'x'.repeat(300))).toBe(true)
    expect(allows('decks', 'description', 'x'.repeat(301))).toBe(false)
    expect(allows('decks', 'description', null)).toBe(false)
  })

  it('changes only the fields that differ, so a new commander keeps the rest of the deck', () => {
    const before = deck('decks/krenko', 'players/wren', 'Krenko, Mob Boss', { label: 'Krenko', bracket: 3, mix: { aggro: 60, control: 0, combo: 0, midrange: 40 } })
    const typed = {
      player: 'players/wren', commander: 'Krenko, Tin Street Kingpin', secondCommander: '', label: 'Krenko', bracket: 3,
      mix: { aggro: 60, control: 0, combo: 0, midrange: 40 }, link: '', description: '',
    }
    expect(changes(before, deckValues(typed))).toEqual({ commander: 'Krenko, Tin Street Kingpin' })
    expect(changes(before, deckValues({ ...typed, commander: 'Krenko, Mob Boss' }))).toEqual({})
  })

  it('changes the style only when a share differs, and may empty it', () => {
    const before = deck('decks/krenko', 'players/wren', 'Krenko, Mob Boss', { mix: { aggro: 60, control: 0, combo: 0, midrange: 40 } })
    const typed = { player: 'players/wren', commander: 'Krenko, Mob Boss', secondCommander: '', label: '', bracket: null, link: '', description: '' }
    expect(changes(before, deckValues({ ...typed, mix: { aggro: 60, control: 0, combo: 0, midrange: 40 } }))).toEqual({})
    expect(changes(before, deckValues({ ...typed, mix: { aggro: 55, control: 0, combo: 0, midrange: 45 } }))).toEqual({
      mix: { aggro: 55, control: 0, combo: 0, midrange: 45 },
    })
    expect(changes(before, deckValues({ ...typed, mix: null }))).toEqual({ mix: null })
  })
})
