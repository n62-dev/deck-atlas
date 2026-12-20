// Made-up data for members.html: names, devices, snapshots. Nothing here is real; the repo is public.
const GROUP = 'Friday table'
const ADMIN = 'Wren'
/** The recovery code: 26 characters, shown in groups of four. */
const RECOVERY = 'K7QM2XRP9DFAWT4CH8NVJ3ZE5B'
/** The check code both sides read out: 16 characters in four groups. */
const CHECK = 'K7QM-2XRP-9DFA-WT4C'
const CHECK_OTHER = 'K7QM-2XRP-9DFB-WT4C'

const PEOPLE = [
  { name: 'Wren', online: true },
  { name: 'Tobin', online: true },
  { name: 'Isolde', online: true },
  { name: 'Caspian', online: false },
  { name: 'Fenn', online: false },
]
/** Every device the admin panel lists. `label` is typed by the admin and empty by default; it shows only where a player has two or more. */
const DEVICES = [
  { id: 'd1', who: 'Wren', label: '', away: false, unseen: 0 },
  { id: 'd2', who: 'Tobin', label: '', away: false, unseen: 0 },
  { id: 'd3', who: 'Caspian', label: 'tablet', away: true, unseen: 2 },
  { id: 'd4', who: 'Isolde', label: '', away: false, unseen: 0 },
  { id: 'd5', who: 'Caspian', label: 'phone', away: true, unseen: 0 },
  { id: 'd6', who: 'Fenn', label: '', away: true, unseen: 0 },
]
const REMOVED = [{ who: 'Fenn', when: 'Sun 13 Dec' }]
const WAITING = [{ id: 'wf', who: 'Fenn', n: 3, what: 'a game on Fri 11 Dec and 2 deck changes, made on Fenn’s removed device before the removal' }]

/** Weekly snapshots, newest first, and what going back to each would take back from today's data. */
const SNAPSHOTS = [
  { date: 'Sun 13 Dec', games: 6, decks: 1, players: 0, edits: 38 },
  { date: 'Sun 6 Dec', games: 11, decks: 2, players: 0, edits: 71 },
  { date: 'Sun 29 Nov', games: 17, decks: 3, players: 1, edits: 120 },
  { date: 'Sun 22 Nov', games: 23, decks: 5, players: 1, edits: 168 },
  { date: 'Sun 15 Nov', games: 28, decks: 6, players: 2, edits: 205 },
]
const TAKEN_BACK = [
  'Game Fri 18 Dec, Isolde won', 'Game Fri 11 Dec, Tobin won', 'Game Fri 11 Dec, a draw', 'Game Fri 4 Dec, Wren won',
  'Game Thu 3 Dec, Caspian won', 'Game Fri 27 Nov, Fenn won', 'Deck “Goblin tribal” made by Tobin', 'Deck “Slow roll” edited by Isolde',
  'Player Fenn renamed', 'Deck “Slow roll” colour changed',
]
