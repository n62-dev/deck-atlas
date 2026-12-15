// @ts-nocheck: this runs the old page's own untyped code
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

/*
 * Runs a backup through the old Deck Atlas page's own standings(). The page lives in a repo next to this one, so CI
 * can't do it; it compares with made-up-standings.json instead. After changing made-up-backup.json, write that again:
 *   node tools/move-old-data/old-page.mjs
 */
const here = new URL('.', import.meta.url)
const playgroup = new URL('../../../deck-atlas/playgroup/', here)
const page = new URL('deck_pentagon_playgroup.html', playgroup)

export const hasOldPage = existsSync(page)

/**
 * The real backups on this computer. They hold the group's names and never go into this repo.
 * @returns {{ name: string, text: string }[]}
 */
export function realBackups() {
  const folder = new URL('backups/', playgroup)
  if (!existsSync(folder)) return []
  return readdirSync(folder)
    .filter(name => name.endsWith('.json'))
    .map(name => ({ name, text: readFileSync(new URL(name, folder), 'utf8') }))
}

/** The page's script with a browser that does nothing, and its inner functions handed out. */
function loadPage() {
  const script = readFileSync(page, 'utf8').match(/<script>([\s\S]*)<\/script>/)[1]
  const nothing = new Proxy(function () {}, {
    get: (_, key) => (key === Symbol.toPrimitive ? () => '' : key === Symbol.iterator ? () => [][Symbol.iterator]() : nothing),
    set: () => true,
    apply: () => nothing,
    construct: () => nothing,
  })
  const browser = { document: nothing, localStorage: nothing, location: { hash: '', search: '' }, URL, setTimeout: () => 0, clearTimeout: () => 0 }
  for (const name of ['matchMedia', 'addEventListener', 'ResizeObserver', 'IntersectionObserver', 'requestAnimationFrame', 'navigator', 'CSS']) {
    browser[name] = nothing
  }
  browser.window = browser
  const inside = '{ S, mergeAreas, gameList, standings, filteredGames, statFilters, nightOf, podOf }'
  vm.runInNewContext(script.replace(/\}\)\(\);\s*$/, `window.old = ${inside}; })();`), browser)
  return browser.old
}

/** Back into the folders the page read its records from: kind, area, id. */
function toStore(backup) {
  const store = { players: new Map(), decks: new Map(), games: new Map() }
  const put = (kind, area, id, data) => {
    const source = area || 'legacy'
    if (!store[kind].has(source)) store[kind].set(source, new Map())
    store[kind].get(source).set(id, { data, path: `${kind}/${source}/${id}` })
  }
  for (const [key, player] of Object.entries(backup.players)) {
    const id = key.split('|')[0]
    put('players', player.area, id, player)
    for (const deck of Object.values(player.decks)) put('decks', deck.area, deck.id, { ...deck, player: id })
  }
  for (const deck of backup.deletedDecks) put('decks', deck.area, deck.id, deck)
  for (const game of backup.games) put('games', game.area, game.id, game)
  return store
}

/** Standings for all games and for each night, pod size and format, as { players, decks, ownDecks }, by the new ids. */
export function oldPageStandings(backup) {
  const { S, mergeAreas, gameList, standings, filteredGames, statFilters, nightOf, podOf } = loadPage()
  S.ownerArea = backup.ownerArea
  mergeAreas(toStore(backup))
  const games = gameList()
  const seats = games.flatMap(game => game.seats)

  const newId = (kind, key) => {
    // A record that isn't in the backup: only the seats still know its area.
    const missing = () => seats.map(seat => (kind === 'players' ? [seat.player, seat.pa] : [seat.deck, seat.da])).find(([id]) => id === key)?.[1]
    return `old/${kind}/${S.area[kind].get(key) ?? missing() ?? ''}/${S.rawId[kind].get(key) ?? key}`
  }
  const deckKey = key => {
    if (!key.startsWith('~unlisted:')) return newId('decks', key)
    const [owner, label] = key.slice('~unlisted:'.length).split('\0')
    return `unlisted:${newId('players', owner)}:${label}`
  }
  const rows = (map, toKey) =>
    Object.fromEntries([...map].map(([key, { played, won, par, score }]) => [toKey(key), { played, won, par, score }]))
  const table = filter => {
    const result = standings(filteredGames(games, { ...statFilters(), ...filter }))
    return {
      players: rows(result.players, key => newId('players', key)),
      decks: rows(result.decks, deckKey),
      ownDecks: rows(result.ownDecks, deckKey),
    }
  }
  const each = (values, filter) => Object.fromEntries([...new Set(values)].sort().map(value => [value, table(filter(value))]))
  return {
    all: table({}),
    night: each(games.map(game => nightOf(game.startedAt || game.createdAt)), night => ({ night })),
    pod: each(games.map(game => podOf(game.seats.length)), pod => ({ pods: new Set([pod]) })),
    format: each(games.map(game => game.format), format => ({ formats: new Set([format]) })),
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const backup = JSON.parse(readFileSync(new URL('made-up-backup.json', here), 'utf8'))
  const target = new URL('made-up-standings.json', here)
  writeFileSync(target, JSON.stringify(oldPageStandings(backup), null, 1).replace(/\{\s+("played[^}]+?)\s+\}/g, (_, row) => `{ ${row.replace(/\s+/g, ' ')} }`) + '\n')
}
