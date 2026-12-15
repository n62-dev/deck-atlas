import { describe, expect, it } from 'vitest'
import madeUp from './made-up-backup.json?raw'
import { readOldBackup } from './old-backup'
import { readOldMix } from './old-deck'

const backup = readOldBackup(madeUp)
const player = (id: string) => backup.players.find(record => record.id === `old/players/${id}`)
const deck = (id: string) => backup.decks.find(record => record.id === `old/decks/${id}`)
const game = (id: string) => backup.games.find(record => record.id === `old/games/u_owner/${id}`)

/** The made-up backup with something changed. */
function changed(change: (backup: any) => void) {
  const copy = JSON.parse(madeUp)
  change(copy)
  return readOldBackup(JSON.stringify(copy))
}

describe('reading an old backup', () => {
  it('reads every record', () => {
    expect(backup.players).toHaveLength(9)
    expect(backup.decks).toHaveLength(9)
    expect(backup.games).toHaveLength(17)
    expect(backup.skipped).toEqual([])
    expect(backup.incomplete).toEqual([])
    expect(new Date(backup.exported).toISOString()).toBe('2026-11-01T10:00:00.000Z')
  })

  it('gives the same records every time', () => {
    expect(readOldBackup(madeUp)).toEqual(backup)
  })

  it('reads a deck', () => {
    expect(deck('/ada--engine')).toEqual({
      id: 'old/decks//ada--engine',
      player: 'old/players//ada',
      commander: 'Cog Regent, the Tireless',
      label: 'Cog Regent',
      bracket: 3,
      colors: 'UR',
      mix: { aggro: 0, control: 20, combo: 60, midrange: 20 },
      deckUrl: 'https://example.com/decks/engine',
      deletedAt: null,
      extra: { sleeves: 'green', stats: { artifacts: 31 } },
    })
  })

  it('keeps fields it does not know', () => {
    expect(player('/ada')?.extra).toEqual({ favourite_land: 'Island' })
    expect(deck('u_dora/dora--vale')?.extra).toEqual({ archetype: { aggro: 10, control: 30, stax: 60 } })
    expect(game('g-01')?.raw).toMatchObject({ table_shape: 'round', verifiedBy: 'u_owner', verifiedAt: expect.any(Number) })
    expect(game('g-01')?.raw.seats).toMatchObject([{ mulligans: 2 }, {}, {}, {}])
    expect(game('g-09')?.raw.seats).toMatchObject([{}, { labelWas: 'Wet Feet' }, {}])
  })

  it('keeps records with the same id in two areas apart', () => {
    expect(player('u_owner/dora')?.name).toBe('Dora')
    expect(player('u_dora/dora')?.name).toBe('Dora K')
    expect(deck('u_owner/dora--vale')?.player).toBe('old/players/u_owner/dora')
    expect(deck('u_dora/dora--vale')?.player).toBe('old/players/u_dora/dora')
  })

  it('keeps deleted players and decks as deleted', () => {
    expect(player('u_owner/esra')?.deletedAt).toEqual(expect.any(Number))
    expect(deck('u_owner/esra--anvil')).toMatchObject({ player: 'old/players/u_owner/esra', deletedAt: null })
    expect(deck('u_cleo/cleo--gone')).toMatchObject({ player: 'old/players/u_cleo/cleo', deletedAt: expect.any(Number) })
    expect(game('g-17')?.deletedAt).toEqual(expect.any(Number))
  })

  it('points games at a moved deck’s new place', () => {
    expect(deck('/ada--storm')?.deletedAt).toEqual(expect.any(Number))
    expect(game('g-04')?.seats[0].deck).toBe('old/decks/u_owner/dora--storm')
  })

  it('finds players and decks for seats that do not say the area', () => {
    expect(game('g-08')?.seats[0]).toMatchObject({ player: 'old/players//ada', deck: 'old/decks//ada--engine' })
    expect(game('g-08')?.seats[2].player).toBe('old/players/u_owner/cleo')
  })

  it('keeps an id for a player who is gone for good', () => {
    expect(player('u_owner/fynn')).toBeUndefined()
    expect(game('g-04')?.seats[3].player).toBe('old/players/u_owner/fynn')
  })

  it('folds tempo into aggro and control', () => {
    expect(deck('u_brik/brik--tide')?.mix).toEqual({ aggro: 37, control: 18, combo: 45, midrange: 0 })
    expect(readOldMix({ tempo: 0.5, combo: 0.5 })).toEqual({ aggro: 25, control: 25, combo: 50, midrange: 0 })
    expect(readOldMix({ aggro: 1, control: 1, combo: 1 })).toEqual({ aggro: 34, control: 33, combo: 33, midrange: 0 })
    expect(readOldMix({ stax: 100 })).toBeNull()
  })

  it('drops links that are not web addresses', () => {
    const read = changed(file => { file.players.ada.decks.engine.deck_url = 'javascript:alert(1)' })
    expect(read.decks[0].deckUrl).toBe('')
  })

  it('says what it could not read and reads the rest', () => {
    const read = changed(file => {
      file.players['../x'] = { name: 'X', decks: {} }
      delete file.players.ada.decks.engine.commander
      file.games[0].seats = []
      file.incomplete = ['some games couldn\'t be loaded']
    })
    expect(read.skipped).toEqual([
      'a player without a usable id',
      'deck ada--engine, which has no commander',
      'game g-01, which doesn\'t have 2 to 8 seats',
    ])
    expect(read.incomplete).toEqual(['some games couldn\'t be loaded'])
    expect(read.games).toHaveLength(16)
  })

  it('refuses other files', () => {
    expect(() => readOldBackup('{')).toThrow('damaged')
    expect(() => readOldBackup('{"ada--engine": {"commander": "X"}}')).toThrow('not a full backup')
    expect(() => changed(file => { file.version = 3 })).toThrow('version')
  })
})
