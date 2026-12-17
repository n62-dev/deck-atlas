import { fieldsOf, type Kind } from '../../src/core/fields'
import { sameName } from '../../src/core/names'
import type { Edit, Stored } from '../../src/core/merge'
import { GROUP_ID } from '../../src/core/records'
import { isFields, type Fields } from '../../src/core/values'
import { unlistedKey, type OldGame, type OldSeat } from './old-standings'

/**
 * Turns "Back up everything" of the old page into the app's records. What is moved and what stays behind is settled under "Moving over
 * from the old page" in docs/data-and-sync.md. The old format is described in playgroup/SCHEMA.md in the deck-atlas repo.
 */

/** Something in the backup is different from what was agreed. Says what and where. */
export class Stop extends Error {}

export interface Moved {
  players: Stored<'players'>[]
  decks: Stored<'decks'>[]
  games: Stored<'games'>[]
  /** The same games as the old page had them, and the new ids by the old ones, to compare both. */
  oldGames: OldGame[]
  newPlayers: NewIds
  newDecks: NewIds
  /** In words. */
  leftBehind: string[]
}
/** By old id, or `unlistedKey` for a deck that wasn't listed. The old page stored records in areas, one for each person. */
type NewIds = Map<unknown, { id: string; area: unknown }>

// The fields a backup may have. Anything else, such as a claim or a deleted player, is a case nobody has decided on.
const BACKUP = ['kind', 'version', 'page', 'exported', 'exportedBy', 'ownerArea', 'incomplete', 'players', 'games', 'deletedDecks']
const PLAYER = ['name', 'area', 'createdBy', 'createdAt', 'decks']
const DECK = [
  'id', 'area', 'createdBy', 'art', 'art_data', 'art_hash', 'commander', 'label', 'theme', 'bracket', 'colors', 'mana_cost', 'type_line',
  'archetype', 'game_plan', 'key_cards', 'stats', 'artist', 'deck_url',
]
const STATS = ['lands', 'creatures', 'instants_sorceries', 'avg_mana_value']
const GAME = [
  'id', 'area', 'format', 'variant', 'planechase', 'seats', 'firstSeat', 'status', 'winners', 'draw', 'winning_move', 'notes', 'turns',
  'startedAt', 'endedAt', 'createdAt', 'createdBy', 'verifiedAt', 'verifiedBy',
]
const SEAT = ['player', 'pa', 'deck', 'da', 'name', 'label', 'commander', 'borrowed', 'ownerName', 'ownerPlayer', 'labelWas']

const TYPES: Fields = { ffa: 'free-for-all', duel: 'duel' }

/** `now` is the time of every edit in the new records. */
export function move(json: string, now: number): Moved {
  const backup = readBackup(json)
  const moved: Moved = { players: [], decks: [], games: [], oldGames: [], newPlayers: new Map(), newDecks: new Map(), leftBehind: [] }
  const edit: Edit = { time: now, byOwner: false }

  // Goes on after a problem, so that one run shows all of them.
  const problems: string[] = []
  const forEach = <T>(items: T[], take: (item: T) => void) => items.forEach(item => {
    try {
      take(item)
    } catch (error) {
      if (!(error instanceof Stop)) throw error
      problems.push(error.message)
    }
  })

  forEach(Object.entries(backup.players), ([oldId, value]) => {
    const where = `Player “${oldId}”`
    const id = addId(moved.newPlayers, 'players', oldId.split('|')[0], isFields(value) && value.area, where)
    if (!isFields(value) || !isFields(value.decks)) throw new Stop(`${where} has no list of decks.`)
    forEach(Object.entries(value.decks), ([key, deck]) => moveDeck(deck, id, `${where}, deck “${key}”`))

    const { name, createdAt } = known(value, PLAYER, where)
    const player = newRecord('players', id, { name: trim(name), createdAt }, edit, where)
    // As the app's own check for a new player.
    if (moved.players.some(other => sameName(other.name, player.name))) throw new Stop(`${where} has the same name as another one.`)
    moved.players.push(player)
  })

  function moveDeck(value: unknown, player: string, where: string) {
    const id = addId(moved.newDecks, 'decks', isFields(value) && value.id, isFields(value) && value.area, where)
    const raw = known(value, DECK, where)
    known(raw.stats, STATS, `${where}, stats`)
    const { commander, label, bracket, archetype: mix, deck_url: deckUrl } = raw
    moved.decks.push(newRecord('decks', id, { player, commander: trim(commander), label: trim(label), bracket, mix, deckUrl }, edit, where))
  }

  const isDeleted = (game: unknown) => isFields(game) && !!game.deletedAt
  const games = backup.games.filter(game => !isDeleted(game))
  forEach(games, value => {
    const date = isFields(value) && typeof value.startedAt === 'number' ? new Date(value.startedAt).toLocaleDateString('sv') : 'an unknown date'
    const where = `Game “${isFields(value) ? value.id : ''}” of ${date}`
    const raw = known(value, GAME, where)
    if (raw.status !== 'done') throw new Stop(`${where} isn't finished. Finish or cancel it on the old page, then make a new backup.`)
    if (!TYPES[raw.format as string] || raw.variant) throw new Stop(`${where} is of the type “${raw.variant || raw.format}”. Only free-for-all and duels are expected.`)
    if (!raw.startedAt) throw new Stop(`${where} doesn't say when it was played.`)
    if (!Array.isArray(raw.seats) || !Array.isArray(raw.winners) || typeof raw.draw !== 'boolean') throw new Stop(`${where} has no seats or no result.`)
    if (raw.winners.length > (raw.draw ? 0 : 1)) throw new Stop(`${where} has ${raw.draw ? 'a winner although it is a draw' : 'several winners'}.`)
    if (raw.winners.length === 0 && !raw.draw) throw new Stop(`${where} has no winner and isn't a draw. Fix it on the old page, then make a new backup.`)

    const seats = raw.seats.map((seat, index) => ({ ...moveSeat(seat, `${where}, seat ${index + 1}`), side: index }))
    const result = {
      type: TYPES[raw.format as string], seats, winners: raw.draw ? seats.map(seat => seat.side) : raw.winners, firstSeat: null, direction: null,
    }
    const { startedAt: playedAt, notes: note, winning_move: winningMove, turns } = raw
    moved.games.push(newRecord('games', newId('games'), { result, playedAt, note, winningMove, turns }, edit, where))
    moved.oldGames.push(raw as unknown as OldGame)
  })

  function moveSeat(value: unknown, where: string) {
    const raw = known(value, SEAT, where)
    const player = find(moved.newPlayers, raw.player, raw.pa, `${where}: the player`)
    if (typeof raw.borrowed !== 'boolean') throw new Stop(`${where} doesn't say whether the deck is borrowed.`)
    if (raw.ownerPlayer && (raw.deck || !raw.borrowed)) throw new Stop(`${where} names an owner, but the deck is listed or not borrowed.`)
    if (raw.deck) return { player, deck: find(moved.newDecks, raw.deck, raw.da, `${where}: the deck`) }

    // "Deck not listed". The old page saved the name that was typed twice.
    const { commander, label } = raw
    if (!label || typeof label !== 'string') throw new Stop(`${where} has no deck.`)
    if (commander !== label) throw new Stop(`${where} has a deck that isn't listed, with two names: “${label}” and “${commander}”.`)
    // The old page counts such a deck by its name as typed, so the name can't be tidied here without changing what it counts.
    if (label !== label.trim()) throw new Stop(`${where} has a deck that isn't listed, “${label}”, with spaces around its name. Correct it with Edit game on the old page, then make a new backup.`)
    if (raw.borrowed && !raw.ownerPlayer) {
      throw new Stop(`${where} has a borrowed deck that isn't listed, “${label}”, and doesn't say whose it is. Say so with Edit game on the old page, then make a new backup.`)
    }
    const owner = raw.ownerPlayer ? find(moved.newPlayers, raw.ownerPlayer, null, `${where}: the deck's owner`) : player
    const key = unlistedKey(raw as unknown as OldSeat)
    if (!moved.newDecks.has(key)) {
      const id = addId(moved.newDecks, 'decks', key, null, where)
      moved.decks.push(newRecord('decks', id, { player: owner, commander, label }, edit, where))
    }
    return { player, deck: moved.newDecks.get(key)!.id }
  }

  if (problems.length > 0) throw new Stop(problems.join('\n'))

  const tell = (count: number, what: string) => { if (count > 0) moved.leftBehind.push(`${what}: ${count}`) }
  tell(backup.games.length - games.length, 'deleted or cancelled games')
  tell(games.filter(game => (game as Fields).planechase).length, 'games marked as Planechase, now without the mark')
  tell(games.filter(game => typeof (game as Fields).firstSeat === 'number').length, 'games that say who went first, now without it')
  return moved
}

/** The record with the group's name, given when the script runs so that the real name never enters this repo. */
export function groupRecord(name: string, now: number): Stored<'group'> {
  return newRecord('group', GROUP_ID, { name: trim(name) }, { time: now, byOwner: false }, 'The group’s name')
}

/** Names as the app's forms save them, without spaces around. */
const trim = (value: unknown) => (typeof value === 'string' ? value.trim() : value)

function readBackup(json: string): { players: Fields; games: unknown[] } {
  let backup: unknown
  try {
    backup = JSON.parse(json)
  } catch {
    throw new Stop('This file is damaged or not a backup.')
  }
  if (!isFields(backup) || backup.kind !== 'deck-atlas-backup') throw new Stop('This is not a full backup of the old page.')
  const { version, players, games, deletedDecks, incomplete } = known(backup, BACKUP, 'The backup')
  if (version !== 4) throw new Stop(`The backup has version ${version} instead of 4. Make a new one on the old page.`)
  if (incomplete) throw new Stop(`The backup says it is incomplete: ${incomplete}. Reload the old page and make a new one.`)
  if (!isFields(players) || !Array.isArray(games) || !Array.isArray(deletedDecks)) throw new Stop('The backup has no players, games or deleted decks.')
  if (deletedDecks.length > 0) {
    throw new Stop(`The backup has moved or deleted decks: ${deletedDecks.map(deck => (isFields(deck) ? deck.id : deck)).join(', ')}.`)
  }
  return { players, games }
}

/** The fields of something in the backup, if there are only expected ones. */
function known(value: unknown, names: string[], where: string): Fields {
  if (!isFields(value)) throw new Stop(`${where} can't be read.`)
  const unexpected = Object.keys(value).filter(name => !names.includes(name))
  if (unexpected.length > 0) throw new Stop(`${where} has something unexpected: ${unexpected.join(', ')}.`)
  return value
}

function newId(kind: Kind): string {
  return `${kind}/${crypto.randomUUID()}`
}

function addId(ids: NewIds, kind: Kind, oldId: unknown, area: unknown, where: string): string {
  if (!oldId) throw new Stop(`${where} has no id.`)
  if (ids.has(oldId)) throw new Stop(`${where} is in the backup twice, as “${oldId}”.`)
  const id = newId(kind)
  ids.set(oldId, { id, area })
  return id
}

/** The new id. Very old seats don't say the area, which doesn't matter because every id is there only once. */
function find(ids: NewIds, oldId: unknown, area: unknown, where: string): string {
  const found = ids.get(oldId)
  if (!found || (typeof area === 'string' && area !== found.area)) throw new Stop(`${where} “${oldId}” isn't in the backup.`)
  return found.id
}

/** A record as the app stores it. Fields that aren't given start empty; a given one has to be allowed by the app. */
function newRecord<K extends Kind>(kind: K, id: string, values: Fields, edit: Edit, where: string): Stored<K> {
  const record: Fields = { id, edits: Object.fromEntries(fieldsOf(kind).map(([name]) => [name, edit])) }
  for (const [name, { allows, empty }] of fieldsOf(kind)) {
    record[name] = name in values ? values[name] : empty
    if (!allows(record[name])) throw new Stop(`${where}: the app doesn't allow this ${name}: ${JSON.stringify(record[name])?.slice(0, 200)}`)
  }
  return record as unknown as Stored<K>
}
