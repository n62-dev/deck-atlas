import { isFields, type Fields } from '../../src/core/values'
import { readOldDeck, type OldDeckContent } from './old-deck'
import { readOldGame, type OldGame } from './old-game'
import { idFinder, newId, type FindId } from './old-ids'
import { text, time, unknownFields } from './old-values'

/** Reads "Back up everything" of the old Deck Atlas page. Format: playgroup/SCHEMA.md in the deck-atlas repo. */

export interface OldBackup {
  exported: number
  players: OldPlayer[]
  decks: OldDeck[]
  games: OldGame[]
  /** Records that couldn't be read, and what the page itself said was missing when it made the file. Both for people. */
  skipped: string[]
  incomplete: string[]
}

export interface OldPlayer {
  id: string
  name: string
  createdAt: number
  deletedAt: number | null
  /** Fields this code doesn't know. */
  extra: Fields
}

export interface OldDeck extends OldDeckContent {
  id: string
  /** Id of the player it belongs to. */
  player: string
  deletedAt: number | null
}

const PLAYER_FIELDS = ['name', 'area', 'createdBy', 'createdAt', 'deletedAt', 'decks']
/** What the old page allowed in ids and areas. */
const ID = /^[A-Za-z0-9_\-.~:@+]{1,200}$/

interface RawDeck {
  id: string
  area: string
  /** New id of the player it belongs to. */
  player: string
  raw: Fields
}

export function readOldBackup(json: string): OldBackup {
  const backup = parse(json)
  const ownerArea = areaOf(backup.ownerArea)
  const skipped: string[] = []
  const hasId = (what: string, id: unknown): id is string => {
    const good = typeof id === 'string' && ID.test(id)
    if (!good) skipped.push(`a ${what} without a usable id`)
    return good
  }

  const players: { id: string; area: string; raw: Fields }[] = []
  const decks: RawDeck[] = []
  for (const [key, raw] of Object.entries(backup.players)) {
    const id = key.split('|')[0] // "id|area" where two areas hold the same id
    if (!isFields(raw) || !hasId('player', id)) continue
    const area = areaOf(raw.area)
    const player = newId('players', area, id)
    const own = Object.values(isFields(raw.decks) ? raw.decks : {}).filter(isFields).filter(deck => hasId('deck', deck.id))
    players.push({ id, area, raw })
    for (const deck of own) decks.push({ id: deck.id as string, area: areaOf(deck.area), player, raw: deck })
  }
  const findPlayer = idFinder('players', players, ownerArea)
  for (const raw of (Array.isArray(backup.deletedDecks) ? backup.deletedDecks : []).filter(isFields)) {
    if (!hasId('deck', raw.id) || !hasId('player', raw.player)) continue
    const area = areaOf(raw.area)
    decks.push({ id: raw.id, area, player: findPlayer(raw.player, area) ?? newId('players', area, raw.player), raw })
  }
  const findDeck = followMoves(decks, idFinder('decks', decks, ownerArea))

  return {
    exported: Date.parse(text(backup.exported, 30)),
    players: players.map(({ id, area, raw }) => ({
      id: newId('players', area, id),
      name: text(raw.name, 40) || 'Unnamed player',
      createdAt: time(raw.createdAt) ?? 0,
      deletedAt: time(raw.deletedAt),
      extra: unknownFields(raw, PLAYER_FIELDS),
    })),
    decks: decks.flatMap(({ id, area, player, raw }) => {
      const content = readOldDeck(raw)
      if (!content) skipped.push(`deck ${id}, which has no commander`)
      return content ? [{ id: newId('decks', area, id), player, deletedAt: time(raw.deletedAt), ...content }] : []
    }),
    games: backup.games.flatMap(raw => {
      if (!isFields(raw) || !hasId('game', raw.id)) return []
      const game = readOldGame(raw, newId('games', areaOf(raw.area), raw.id), findPlayer, findDeck)
      if (!game) skipped.push(`game ${raw.id}, which doesn't have 2 to 8 seats`)
      return game ?? []
    }),
    skipped,
    incomplete: Array.isArray(backup.incomplete) ? backup.incomplete.map(reason => text(reason, 100)).filter(Boolean) : [],
  }
}

function parse(json: string): Fields & { players: Fields; games: unknown[] } {
  let backup: unknown
  try {
    backup = JSON.parse(json)
  } catch {
    throw new Error('This file is damaged or not a backup.')
  }
  if (!isFields(backup) || backup.kind !== 'deck-atlas-backup' || !isFields(backup.players) || !Array.isArray(backup.games)) {
    throw new Error('This is not a full backup of Deck Atlas.')
  }
  if (backup.version !== 4 || Number.isNaN(Date.parse(text(backup.exported, 30)))) {
    throw new Error('This backup has a version the app can’t read. Make a new one on the Deck Atlas page.')
  }
  return { ...backup, players: backup.players, games: backup.games }
}

function areaOf(value: unknown): string {
  return typeof value === 'string' && ID.test(value) ? value : ''
}

/**
 * Giving a deck to another player left a deleted copy behind, which names the new one. Games played before that still
 * point at the copy; here they get the deck as it is now.
 */
function followMoves(decks: RawDeck[], find: FindId): FindId {
  const moves = new Map(decks.filter(deck => time(deck.raw.deletedAt) !== null).map(({ id, area, raw }) =>
    [newId('decks', area, id), find(raw.movedTo, raw.movedArea ?? area)]
  ))
  return (id, area) => {
    let found = find(id, area)
    for (let hops = 0; hops < 6 && found && moves.get(found); hops++) found = moves.get(found) ?? null
    return found
  }
}
