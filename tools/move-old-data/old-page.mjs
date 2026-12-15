// @ts-nocheck: this runs the old page's own untyped code
import { readFileSync, writeFileSync } from 'node:fs'
import vm from 'node:vm'

/*
 * Runs the made-up backup through the old page's own standings() and writes made-up-standings.json, which the tests compare with. The page
 * lives in a repo next to this one. Only needed after changing made-up-backup.json:
 *   node tools/move-old-data/old-page.mjs
 */
const page = new URL('../../../deck-atlas/playgroup/deck_pentagon_playgroup.html', import.meta.url)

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
  vm.runInNewContext(script.replace(/\}\)\(\);\s*$/, 'window.old = { S, mergeAreas, gameList, standings }; })();'), browser)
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
  for (const [id, player] of Object.entries(backup.players)) {
    put('players', player.area, id, player)
    for (const deck of Object.values(player.decks)) put('decks', deck.area, deck.id, { ...deck, player: id })
  }
  for (const game of backup.games) put('games', game.area, game.id, game)
  return store
}

const backup = JSON.parse(readFileSync(new URL('made-up-backup.json', import.meta.url), 'utf8'))
const { S, mergeAreas, gameList, standings } = loadPage()
S.ownerArea = backup.ownerArea
mergeAreas(toStore(backup))
const { players, ownDecks } = standings(gameList())

const rows = counts => [...counts].map(([key, { played, won }]) =>
  // A deck that isn't listed is "~unlisted:owner\0name" there, and "owner: name" in old-standings.ts.
  `    ${JSON.stringify(key.replace('~unlisted:', '').replace('\0', ': '))}: [${played}, ${won}]`).sort().join(',\n')
writeFileSync(new URL('made-up-standings.json', import.meta.url),
  `{\n  "players": {\n${rows(players)}\n  },\n  "ownDecks": {\n${rows(ownDecks)}\n  }\n}\n`)
