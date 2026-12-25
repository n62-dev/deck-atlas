import type { GameRecord } from './records'
import type { CommanderDamage, TableSetup } from './table'
import type { WinRule } from './winning'
import { BONUSES, OLD_BALANCE, ordinal, type Balance, type Bonus } from './turn-order'

/**
 * Every mode of game and everything about it, in one list (MODES). A new mode is one more entry: the start screen, the window for a new
 * game, Settings, turn order balance and saving follow it. The rules are code, the same on every phone of the same version; a game saves
 * what it was played with (`setupFor`, `setupOf`), so a change here never rewrites a game. Decided in docs/game-modes-research.md.
 */

/** No table has more players: 6 tiles are what a phone can show. Stored games may hold up to 8 (`MAX_SEATS` in records.ts). */
export const MAX_PLAYERS = 6

export interface Mode {
  label: string
  /** What it is, in one short line, for Settings' list of modes. */
  about: string
  /** Its symbol on the orb round the atlas device: the inside of a 24 by 24 SVG, drawn with lines (mockups/device-family.js). */
  icon: string
  /** It can be started, and its games are read. A mode that isn't built is only listed; its games from a newer phone wait for an update. */
  built: boolean
  /** Its games count in Chronicle's ranking and a deck's record; those of the others get lines of their own (Norman, 2026-12-25). */
  ranked: boolean
  /** How many players it takes, 2 to MAX_PLAYERS. */
  counts: readonly number[]
  /**
   * Another number of players switches to a built mode that takes it and also has this (2 players are a Duel, more a Free-for-all).
   * Without it the other numbers are greyed out.
   */
  countPicksMode: boolean
  /** The starting life a new table gets; Settings can change it per mode. */
  life: number
  /** How seats form teams: none, the two long sides of the table, or one player against the rest. */
  teams: 'none' | 'columns' | 'one-against-rest'
  /** What a team shares. Without poison each player has their own; without anything they only win together (Emperor). */
  shares: readonly ('life' | 'poison' | 'turns')[]
  /** Poison that knocks out a seat, or a team that shares it. */
  poison: number
  /** How commander damage counts: the first is the default, and more than one make it a setting. */
  commanderDamage: readonly CommanderDamage[]
  /** Who skips the first draw (CR 103.8): nobody, the first player, or the first team. Not used by the app yet. */
  firstDrawSkip: 'none' | 'player' | 'team'
  /** Who goes first: anyone chosen at the table, who in Archenemy is the archenemy, or one of the two emperors. */
  firstPlayer: 'chosen' | 'archenemy' | 'emperor'
  /** How it is won, unless by the last side left (winning.ts). */
  win?: WinRule
  /** Turn order balance, per number of players: what each place in the turn order gets. None: the mode has no balance. */
  balance: Readonly<Partial<Record<number, Balance>>>
}

/** Norman's table (2026-12-16). The first player's malus shows only in Settings. */
const FREE_FOR_ALL_BALANCE = {
  3: ['malus', 'scry-1', 'mana'],
  4: ['malus', null, 'scry-2', 'mana'],
  5: ['malus', null, 'scry-1', 'scry-2', 'mana'],
  6: ['malus', null, null, 'scry-1', 'scry-2', 'mana'],
} as const

const NONE = { teams: 'none', shares: [] } as const

/** The symbols, from the device family mockup: seats round a table, and for Emperor and Star what they are about. */
const ICON = {
  freeForAll: '<circle cx="12" cy="4.5" r="2.3"/><circle cx="19.5" cy="12" r="2.3"/><circle cx="12" cy="19.5" r="2.3"/><circle cx="4.5" cy="12" r="2.3"/>',
  duel: '<circle cx="12" cy="4.5" r="2.3"/><circle cx="12" cy="19.5" r="2.3"/><path d="M6 12h12"/>',
  teams: '<circle cx="7.5" cy="6" r="2.3"/><circle cx="16.5" cy="6" r="2.3"/><circle cx="7.5" cy="18" r="2.3"/><circle cx="16.5" cy="18" r="2.3"/><path d="M3 12h18"/>',
  archenemy: '<circle cx="12" cy="5" r="2.6"/><circle cx="5" cy="19" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M12 9v5"/>',
  emperor: '<path d="M4 17 3 7l5 4 4-6 4 6 5-4-1 10z"/><path d="M5 20h14"/>',
  star: '<path d="m12 3 2.6 6 6.4.5-4.9 4.2 1.5 6.3L12 16.6 6.4 20l1.5-6.3L3 9.5 9.4 9z"/>',
}

const LIST = {
  'free-for-all': {
    label: 'Free-for-all', about: 'Everyone against everyone.',
    icon: ICON.freeForAll, built: true, ranked: true, counts: [3, 4, 5, 6], countPicksMode: true, life: 40, ...NONE, poison: 10,
    commanderDamage: ['player'], firstDrawSkip: 'none', firstPlayer: 'chosen', balance: FREE_FOR_ALL_BALANCE,
  },
  duel: {
    label: 'Duel', about: 'One against one.',
    icon: ICON.duel, built: true, ranked: false, counts: [2], countPicksMode: true, life: 40, ...NONE, poison: 10,
    commanderDamage: ['player'], firstDrawSkip: 'player', firstPlayer: 'chosen', balance: {},
  },
  'two-headed-giant': {
    label: 'Two-Headed Giant', about: 'Two teams of two; each team shares its life and its turns.',
    icon: ICON.teams, built: true, ranked: false, counts: [4], countPicksMode: false, life: 60, teams: 'columns', shares: ['life', 'poison', 'turns'],
    poison: 15, commanderDamage: ['team', 'player'], firstDrawSkip: 'team', firstPlayer: 'chosen', balance: {},
  },
  archenemy: {
    label: 'Archenemy', about: 'One player against all the others.',
    icon: ICON.archenemy, built: true, ranked: false, counts: [4, 5, 6], countPicksMode: false, life: 60, teams: 'one-against-rest', shares: ['life', 'turns'],
    poison: 10, commanderDamage: ['player'], firstDrawSkip: 'none', firstPlayer: 'archenemy', balance: {},
  },
  emperor: {
    label: 'Emperor', about: 'Two teams of three, each led by the emperor in its middle.',
    icon: ICON.emperor, built: true, ranked: false, counts: [6], countPicksMode: false, life: 40, teams: 'columns', shares: [], poison: 10,
    commanderDamage: ['player'], firstDrawSkip: 'none', firstPlayer: 'emperor', win: 'emperor', balance: {},
  },
  star: {
    label: 'Star', about: 'Five players; you win when both of your enemies are out.',
    icon: ICON.star, built: true, ranked: false, counts: [5], countPicksMode: false, life: 40, ...NONE, poison: 10,
    commanderDamage: ['player'], firstDrawSkip: 'none', firstPlayer: 'chosen', win: 'across', balance: {},
  },
} satisfies Record<string, Mode>

/** Every mode, also one that isn’t built yet. */
export type ModeId = keyof typeof LIST
export const MODES: Record<ModeId, Mode> = LIST
/** A mode as a game stores it. Only built ones are started or read (`isGameType`). */
export type GameType = ModeId

const ALL = Object.keys(MODES) as ModeId[]
/** The modes that can be started, in the order of the list. Their names are what games and Settings store. */
export const GAME_TYPES: GameType[] = ALL.filter(type => MODES[type].built)
export const isGameType = (value: unknown): value is GameType => typeof value === 'string' && GAME_TYPES.includes(value as GameType)
const mode = (type: GameType): Mode => MODES[type]
/** Whether a game of this mode counts in the ranking. */
export const isRanked = (type: GameType): boolean => mode(type).ranked

/** Every number of players the start screen offers, whatever the mode. */
export const PLAYER_COUNTS = [...new Set(GAME_TYPES.flatMap(type => mode(type).counts))].sort((a, b) => a - b)

/** The mode for this number of players: this one if it takes them, otherwise one that does and also switches by count. The rest stays. */
export function typeFor(type: GameType, count: number): GameType {
  if (mode(type).counts.includes(count) || !mode(type).countPicksMode) return type
  return GAME_TYPES.find(other => mode(other).countPicksMode && mode(other).counts.includes(count)) ?? type
}

/** Whether the window for a new game offers this number of players for this mode: it takes them, or switches to a mode that does. */
export const canHave = (type: GameType, count: number): boolean => mode(typeFor(type, count)).counts.includes(count)

/** The number of players a table of this mode opens with: the one asked for if it fits, otherwise 4 or the first that does. */
export function countFor(type: GameType, wanted: number): number {
  const { counts } = mode(type)
  return counts.includes(wanted) ? wanted : counts.includes(4) ? 4 : counts[0]
}

/** Seats form teams along the long sides of the table (Two-Headed Giant, Emperor). */
export const teamsInColumns = (type: GameType): boolean => mode(type).teams === 'columns'

/** Teammates only win together: life, turns and being out are each player's own (Emperor). */
const playsApart = (type: GameType): boolean => mode(type).teams !== 'none' && mode(type).shares.length === 0

/** One player against all the others (Archenemy): whoever goes first, who also turns up scheme cards. */
export const oneAgainstRest = (type: GameType): boolean => mode(type).teams === 'one-against-rest'

/** The line under the chosen mode's orb round the device: "4 players", "2 teams of 2", or "1 against 3". */
export const lineFor = (type: GameType, count: number): string =>
  teamsInColumns(type) ? `2 teams of ${count / 2}` : oneAgainstRest(type) ? `1 against ${count - 1}` : `${count} players`

/** Whether turn order balance can be switched on for this mode. */
export const hasBalance = (type: GameType): boolean => Object.keys(mode(type).balance).length > 0

/** What turn order balance gives at this table, by place in the turn order: none if it is off, or the mode has no row for this many. */
export const balanceFor = (type: GameType, count: number, on: boolean): Balance | null => (on ? (mode(type).balance[count] ?? null) : null)

/** What Settings offers for commander damage in this mode, and whether it is a choice. */
export const commanderDamageOf = (type: GameType, wanted?: CommanderDamage): CommanderDamage => {
  const { commanderDamage } = mode(type)
  return wanted !== undefined && commanderDamage.includes(wanted) ? wanted : commanderDamage[0]
}

/**
 * The mode of a game kept before it was saved: a built mode for this many seats, with teams if the seats share sides. Only for upgrading
 * what an older version kept on this phone.
 */
export function guessType(count: number, teams: boolean): GameType {
  return GAME_TYPES.find(type => mode(type).counts.includes(count) && teamsInColumns(type) === teams) ?? GAME_TYPES[0]
}

/** How commander damage counts, in words for Settings. */
export const COMMANDER_DAMAGE_WORDS: Record<CommanderDamage, string> = { player: 'Per player', team: 'Team total', off: 'Off' }

/** A mode's turn order balance as Settings shows it: a column per number of players, a row per place in the turn order, and footnotes. */
export interface BalanceTable {
  counts: number[]
  rows: { place: string; cells: string[] }[]
  notes: string[]
}

/** The cells are a bonus in words, "–" for nothing, and empty where a table this size has no such place. A bonus with a note gets a star. */
export function balanceTable(type: GameType): BalanceTable {
  const { balance } = mode(type)
  const counts = Object.keys(balance).map(Number).sort((a, b) => a - b)
  const noted = [...new Set(counts.flatMap(count => balance[count]!))].filter((bonus): bonus is Bonus => bonus !== null && BONUSES[bonus].note !== '')
  const star = (bonus: Bonus) => '*'.repeat(noted.indexOf(bonus) + 1)
  const rows = Array.from({ length: Math.max(0, ...counts) }, (_, place) => ({
    place: ordinal(place + 1),
    cells: counts.map(count => {
      const bonus = balance[count]![place]
      return bonus === undefined ? '' : bonus === null ? '–' : `${BONUSES[bonus].words}${noted.includes(bonus) ? star(bonus) : ''}`
    }),
  }))
  return { counts, rows, notes: noted.map(bonus => `${star(bonus)} ${BONUSES[bonus].note}`) }
}

/** What the start screen chose, for `setupFor`. */
export interface Choices {
  startingLife: number
  /** Per seat in clockwise order: 1 commander, or 2 with a partner. */
  commanders: number[]
  /** Per seat, its side, if the mode has teams; worked out from where the seats are on the screen. */
  sides?: number[]
  balance: boolean
  commanderDamage: CommanderDamage
}

/** Archenemy's teammates each have their own poison (CR 904.13c), Emperor's everything (CR 809); and how the game is won. */
const rulesOf = (type: GameType) => ({
  ...(mode(type).teams !== 'none' && !mode(type).shares.includes('poison') ? { ownPoison: true } : {}),
  ...(playsApart(type) ? { apart: true } : {}),
  ...(mode(type).win ? { win: mode(type).win } : {}),
})

/** The rules a new game is played with, from the mode and the choices. The game keeps them, so this list may change later. */
export function setupFor(type: GameType, { startingLife, commanders, sides, balance, commanderDamage }: Choices): TableSetup {
  const bonuses = balanceFor(type, commanders.length, balance)
  return {
    startingLife, commanders, sides, poisonLimit: mode(type).poison, commanderDamage: commanderDamageOf(type, commanderDamage),
    ...rulesOf(type), ...(oneAgainstRest(type) ? { alone: true } : {}),
    ...(bonuses ? { bonuses } : {}),
  }
}

/**
 * The rules a finished game was played with, to replay its timeline. What it saved wins; a game saved before 2026-12-16 counted commander
 * damage per player, and if turn order balance was on it played the old rule. The number of commanders comes from the timeline and not
 * from the decks, which can change later.
 */
export function setupOf(game: Pick<GameRecord, 'result' | 'startingLife' | 'timeline' | 'turnOrderBalance' | 'bonuses' | 'commanderDamage'>): TableSetup {
  const { result, timeline } = game
  const count = result.seats.length
  const usesSecond = (seat: number) => (timeline ?? []).some(entry =>
    (entry.kind === 'commander-damage' && entry.commander === 1 && entry.from === seat)
    || (entry.kind === 'commander-tax' && entry.commander === 1 && entry.seat === seat))
  const bonuses = game.bonuses ?? (game.turnOrderBalance ? OLD_BALANCE(count) : null)
  return {
    startingLife: game.startingLife ?? mode(result.type).life,
    commanders: Array.from({ length: count }, (_, seat) => (usesSecond(seat) ? 2 : 1)),
    sides: result.seats.map(seat => seat.side),
    poisonLimit: mode(result.type).poison,
    commanderDamage: game.commanderDamage ?? 'player',
    ...rulesOf(result.type),
    ...(bonuses ? { bonuses } : {}),
  }
}
