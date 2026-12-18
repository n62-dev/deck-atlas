import { describe, expect, it } from 'vitest'
import { differences } from './compare'
import madeUp from './made-up-backup.json?raw'
import { move } from './move'

const NOW = 1_800_000_000_000
const moved = move(madeUp, NOW)
const { players, decks, games } = moved
const nameOf = (id: string) => players.find(player => player.id === id)?.name
const deckOf = (id: string) => decks.find(deck => deck.id === id)!
const game = (note: string) => games.find(game => game.note.startsWith(note))!
/** A game's seats in words. */
const seats = (note: string) => game(note).result.seats.map(({ player, deck }) => `${nameOf(player)}: ${nameOf(deckOf(deck).player)}'s ${deckOf(deck).label}`)

/** The made-up backup with something changed. */
function changed(change: (backup: any) => void) {
  const copy = JSON.parse(madeUp)
  change(copy)
  return move(JSON.stringify(copy), NOW)
}

describe('moving a backup over', () => {
  it('moves every player, deck and finished game', () => {
    expect(players.map(player => player.name)).toEqual(['Ada', 'Brik', 'Cleo', 'Dora', 'Esra'])
    expect(decks.map(deck => `${nameOf(deck.player)}: ${deck.label}`)).toEqual([
      'Ada: Cog Regent', 'Ada: Door', 'Brik: Tide', 'Cleo: Moth Queen', 'Dora: Hollow Vale', 'Brik: Rust Choir', 'Cleo: Paper Crown', 'Esra: Paper Crown',
    ])
    expect(games).toHaveLength(7)
    expect(moved.leftBehind).toEqual([
      'deleted or cancelled games: 2', 'games marked as Planechase, now without the mark: 1', 'games that say who went first, now without it: 1',
    ])
  })

  it('fills in a player and a deck', () => {
    expect(players[0]).toMatchObject({ name: 'Ada', createdAt: 1788264000000, phones: {}, deletedAt: null, mergedInto: null })
    expect(decks[0]).toEqual({
      id: expect.stringMatching(/^decks\/[0-9a-f-]{36}$/), player: players[0].id, commander: 'Cog Regent, the Tireless', secondCommander: '', label: 'Cog Regent',
      bracket: 3, mix: { aggro: 0, control: 20, combo: 60, midrange: 20 }, deckUrl: 'https://example.com/decks/engine', description: '', deletedAt: null, goneAt: null, mergedInto: null,
      edits: expect.objectContaining({ commander: { time: NOW, byOwner: false }, mergedInto: { time: NOW, byOwner: false } }),
    })
  })

  it('takes the spaces from around names, as the app\'s forms do', () => {
    const tidied = changed(backup => {
      backup.players.ada.name = ' Ada '
      Object.assign(backup.players.ada.decks.door, { label: 'Door ', commander: ' Door of Dusk // Hall of Dawn' })
    })
    expect(tidied.players[0].name).toBe('Ada')
    expect(tidied.decks[1]).toMatchObject({ label: 'Door', commander: 'Door of Dusk // Hall of Dawn' })
  })

  it('keeps a two-sided card as one commander', () => {
    expect(decks[1]).toMatchObject({ commander: 'Door of Dusk // Hall of Dawn', secondCommander: '', bracket: null })
  })

  it('fills in a game', () => {
    expect(game('Verified')).toMatchObject({
      result: { type: 'free-for-all', winners: [0], firstSeat: null, direction: null }, playedAt: 1790964000000, winningMove: 'Infinite cogs',
      winningMoveType: null, turns: 9, endedAt: null, planechase: null, timeline: null, deletedAt: null,
    })
    expect(game('Verified').result.seats.map(seat => seat.side)).toEqual([0, 1, 2, 3])
    expect(game('A duel').result.type).toBe('duel')
    expect(game('A duel').turns).toBeNull()
  })

  it('lets every side win a draw', () => {
    expect(game('A draw').result.winners).toEqual([0, 1, 2])
  })

  it('points seats at decks, also borrowed ones and those that were not listed', () => {
    expect(seats('Two listed decks')).toEqual(["Ada: Brik's Tide", "Brik: Ada's Cog Regent", "Dora: Dora's Hollow Vale"])
    expect(seats('Decks that')).toEqual(["Ada: Brik's Rust Choir", "Brik: Brik's Rust Choir", "Cleo: Cleo's Paper Crown"])
    expect(seats('The same unlisted')).toEqual(["Ada: Ada's Door", "Brik: Brik's Rust Choir", "Esra: Esra's Paper Crown"])
    expect(decks.find(deck => deck.label === 'Rust Choir')).toMatchObject({ commander: 'Rust Choir', mix: null, bracket: null, deckUrl: '' })
  })
})

describe('comparing with the old standings', () => {
  it('finds the same games and wins', () => {
    expect(differences(moved)).toEqual([])
  })

  it('says what is different', () => {
    const wrong = changed(() => {})
    wrong.games[0].result.winners = [3]
    expect(differences(wrong)).toEqual([
      'ada: 2 of 6 on the old page, 1 of 6 in the app',
      'dora: 1 of 4 on the old page, 2 of 4 in the app',
      'ada--engine: 1 of 3 on the old page, 0 of 3 in the app',
      'dora--vale: 1 of 4 on the old page, 2 of 4 in the app',
    ])
  })
})

describe('stopping', () => {
  it.each<[what: string, change: (backup: any) => void, message: string]>([
    ['another file', backup => { backup.kind = 'other' }, 'not a full backup'],
    ['another version', backup => { backup.version = 3 }, 'version 3'],
    ['an incomplete backup', backup => { backup.incomplete = ['some games'] }, 'incomplete: some games'],
    ['a moved or deleted deck', backup => { backup.deletedDecks = [{ id: 'ada--gone' }] }, 'moved or deleted decks: ada--gone'],
    ['an unknown field of the backup', backup => { backup.matches = [] }, 'The backup has something unexpected: matches'],
    ['a claim', backup => { backup.players.ada.claims = { id: 'brik' } }, 'Player “ada” has something unexpected: claims'],
    ['a deleted player', backup => { backup.players.ada.deletedAt = 1 }, 'Player “ada” has something unexpected: deletedAt'],
    ['the same player in two areas', backup => { backup.players['ada|u_ada'] = { ...backup.players.ada, decks: {} } }, 'Player “ada|u_ada” is in the backup twice'],
    ['two players with one name', backup => { backup.players.brik.name = 'ada' }, 'Player “brik” has the same name'],
    ['a player without a name', backup => { backup.players.ada.name = '' }, 'Player “ada”: the app doesn\'t allow this name: ""'],
    ['an unknown field of a deck', backup => { backup.players.ada.decks.door.sleeves = 'green' }, 'Player “ada”, deck “door” has something unexpected: sleeves'],
    ['an unknown number of a deck', backup => { backup.players.ada.decks.door.stats.artifacts = 1 }, 'deck “door”, stats has something unexpected: artifacts'],
    ['a deck without a commander', backup => { delete backup.players.ada.decks.door.commander }, 'deck “door”: the app doesn\'t allow this commander'],
    ['a tempo share', backup => { backup.players.ada.decks.door.archetype.tempo = 10 }, 'deck “door”: the app doesn\'t allow this mix: {"aggro":25'],
    ['a link that isn\'t one', backup => { backup.players.ada.decks.door.deck_url = 'javascript:alert(1)' }, 'this deckUrl'],
    ['an unknown field of a game', backup => { backup.games[0].table = 'round' }, 'Game “g-01” of 2026-10-02 has something unexpected: table'],
    ['a running game', backup => { backup.games[0].status = 'playing' }, 'isn\'t finished'],
    ['a team game', backup => { backup.games[0].format = '2hg' }, 'Game “g-01” of 2026-10-02 is of the type “2hg”'],
    ['a game without a date', backup => { backup.games[0].startedAt = 0 }, 'doesn\'t say when'],
    ['a shared win', backup => { backup.games[0].winners = [0, 1] }, 'several winners'],
    ['a draw that someone won', backup => { backup.games[0].draw = true }, 'a winner although it is a draw'],
    ['a game without a winner', backup => { backup.games[0].winners = [] }, 'Game “g-01” of 2026-10-02 has no winner and isn\'t a draw'],
    ['a winner who wasn\'t there', backup => { backup.games[0].winners = [4] }, 'this result'],
    ['an unknown field of a seat', backup => { backup.games[0].seats[1].mulligans = 2 }, 'Game “g-01” of 2026-10-02, seat 2 has something unexpected: mulligans'],
    ['a player who isn\'t there', backup => { backup.games[0].seats[1].player = 'fynn' }, 'seat 2: the player “fynn” isn\'t in the backup'],
    ['a deck that isn\'t there', backup => { backup.games[0].seats[1].deck = 'brik--gone' }, 'seat 2: the deck “brik--gone” isn\'t in the backup'],
    ['a deck in another area', backup => { backup.games[0].seats[1].da = 'u_other' }, 'seat 2: the deck “brik--tide” isn\'t in the backup'],
    ['an owner who isn\'t there', backup => { backup.games[2].seats[0].ownerPlayer = 'fynn' }, 'seat 1: the deck\'s owner “fynn” isn\'t in the backup'],
    ['an owner of a listed deck', backup => { backup.games[1].seats[0].ownerPlayer = 'brik' }, 'seat 1 names an owner'],
    ['a seat without a deck', backup => { backup.games[0].seats[1].deck = null; backup.games[0].seats[1].label = '' }, 'seat 2 has no deck'],
    ['an unlisted deck with two names', backup => { backup.games[2].seats[1].commander = 'Choir' }, 'two names: “rust choir” and “Choir”'],
    ['an unlisted deck with spaces around its name', backup => { Object.assign(backup.games[2].seats[1], { label: 'rust choir ', commander: 'rust choir ' }) },
      'Game “g-03” of 2026-10-02, seat 2 has a deck that isn\'t listed, “rust choir ”, with spaces'],
    ['a borrowed unlisted deck without its owner', backup => { delete backup.games[2].seats[0].ownerPlayer },
      'Game “g-03” of 2026-10-02, seat 1 has a borrowed deck that isn\'t listed, “Rust Choir”, and doesn\'t say whose it is'],
    ['two players whose names differ only by spaces', backup => { backup.players.brik.name = ' Ada ' }, 'Player “brik” has the same name'],
  ])('at %s', (_, change, message) => {
    expect(() => changed(change)).toThrow(message)
  })

  it('shows all problems at once, without those that only follow from another', () => {
    expect(() => changed(backup => {
      backup.players.ada.claims = {}
      backup.players.ada.decks.engine.sleeves = 'green'
      backup.games[4].format = 'star'
    })).toThrow(/^Player “ada”, deck “engine” has .*sleeves\.\nPlayer “ada” has .*claims\.\nGame “g-05” .*“star”.*$/)
  })

  it('at a file that is no backup at all', () => {
    expect(() => move('{', NOW)).toThrow('damaged')
  })
})
