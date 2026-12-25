import { expect, type Locator, type Page } from '@playwright/test'
import { openTab, startGroup, type Starting } from './phones.js'

/**
 * A phone in a group with `count` players, "Player 1" being its owner, each with a deck "Deck 1" and so on. The group is started in
 * Settings from a starting file, as a person would.
 * Doesn't visit the page: `url` null means that it is open already.
 */
export async function openStart(page: Page, count = 4, url: string | null = '/', changes: Record<string, Record<string, unknown>> = {}): Promise<void> {
  // Nobody to connect to; the public relays aren't reached. Nor is Scryfall (Planechase asks it for its cards when switched on), unless a
  // test answers for it with `page.route`, which goes before the context's routes.
  await page.routeWebSocket(/^wss:/, () => {})
  await page.context().route(/^https:\/\/(api|cards)\.scryfall\.(com|io)\//, route => route.abort('internetdisconnected'))
  if (url !== null) await page.goto(url)
  await openTab(page, 'Settings')
  await startGroup(page, 'Player 1', 'Friday table', playersWithDecks(count, 'Player 1', changes))
  await openTab(page, 'Battlefield')
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
}

/**
 * Settings › Battlefield as this phone keeps it from the next page load on: Roll turn order and Roll turn direction (both on by default).
 * Off, the table asks: "Pick first player", then "Pick second player". Call before the page is visited; it holds after every reload.
 */
export async function rolls(page: Page, { order, direction }: { order: boolean; direction: boolean }): Promise<void> {
  await page.addInitScript(({ order, direction }) => {
    const key = 'deck-atlas-preferences'
    const stored = JSON.parse(localStorage.getItem(key) ?? '{}')
    localStorage.setItem(key, JSON.stringify({ ...stored, rollTurnOrder: order, rollTurnDirection: direction }))
  }, { order, direction })
}

/** Both picked on the table, as before the rolls (Norman, 2026-12-19): for tests about the table before anyone starts. */
export const pickByHand = (page: Page): Promise<void> => rolls(page, { order: false, direction: false })

/** On a table that asks "Pick first player" or "Pick second player": a tap on that player's big name. */
export const pick = (page: Page, seat: number): Promise<void> => page.locator(`[data-player-id="${seat}"] .pick`).click()

/**
 * On a table that asks (`pickByHand`): `first` goes first and the turn goes clockwise, the next seat picked as second; a duel and teams
 * have no second to pick.
 */
export async function startWith(page: Page, first: number): Promise<void> {
  await pick(page, first)
  const count = await page.locator('.table .seat').count()
  if (count > 2 && (await page.locator('.table.teams').count()) === 0) await pick(page, (first + 1) % count)
  await expect(page.getByRole('button', { name: /^End turn/ })).toBeVisible()
}

/**
 * On the start screen: "first?" with the draw's random numbers fixed, so that `seat` goes first and the turn goes `direction`. There is
 * no other way to set who starts there (Norman, 2026-12-19: "Goes first" left the seat's sheet). In Emperor the draw is between two seats:
 * `drawn` is 0 or 1.
 */
export async function drawFirstAs(page: Page, seat: number, direction: 'clockwise' | 'counterclockwise' = 'clockwise', drawn = seat): Promise<void> {
  await page.evaluate(([seat, way]) => {
    // drawFirst takes the seat, then the direction; the light's first seat comes after.
    const queue = [seat, way === 'clockwise' ? 0 : 1, 0]
    const real = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = (<T extends ArrayBufferView | null>(array: T): T => {
      if (queue.length && array instanceof Uint32Array && array.length === 1) {
        array[0] = queue.shift()!
        return array
      }
      return real(array as never) as T
    }) as typeof crypto.getRandomValues
  }, [drawn, direction] as const)
  await page.getByRole('button', { name: /^Draw (who goes first|the archenemy)$/ }).click()
  await expect(page.locator(`.start [data-seat="${seat}"] .pill`)).toHaveText(/^(1st|Archenemy)/)
}

/** The starting file of a group with `count` players, "Player 1" (or `first`) being this phone's, each with a deck "Deck 1" and so on. */
export function playersWithDecks(count: number, first = 'Player 1', changes: Record<string, Record<string, unknown>> = {}): Starting {
  const records = Array.from({ length: count }, (_, i) => [
    { id: `players/test-${i + 1}`, time: 1, fields: { name: i === 0 ? first : `Player ${i + 1}`, createdAt: 0, deletedAt: null, mergedInto: null } },
    { id: `decks/test-${i + 1}`, time: 1, fields: { player: `players/test-${i + 1}`, commander: `Commander ${i + 1}`, secondCommander: '', label: `Deck ${i + 1}`, bracket: null, mix: null, deckUrl: '', deletedAt: null, goneAt: null, mergedInto: null, ...changes[`decks/test-${i + 1}`] } },
  ]).flat()
  return { file: { format: 'deck-atlas-start/1', suite: 1, records }, me: first }
}

/** Seats `player` with `deck` at the table, both from the lists. */
export async function seat(page: Page, index: number, player: string, deck: string): Promise<void> {
  await page.locator(`[data-seat="${index}"]`).click()
  await page.getByRole('dialog', { name: 'Pick a player' }).getByRole('button', { name: player, exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: deck, exact: true }).click()
}

/**
 * From the start screen, the window for a new game: the type of game (its orb round the device, by its label) and the number of players,
 * then back to the table. A second tap on the chosen orb would go to the table, so it is only tapped if it isn't chosen yet.
 */
export async function chooseGame(page: Page, { type, players }: { type?: string; players?: number }): Promise<void> {
  await page.getByRole('button', { name: /^Type of game/ }).click()
  const window = page.getByRole('dialog', { name: 'New game' })
  const orb = page.getByRole('group', { name: 'Type of game' }).getByRole('button', { name: type, exact: true })
  if (type && (await orb.getAttribute('aria-pressed')) !== 'true') await orb.click()
  if (players) await window.getByRole('group', { name: 'Number of players' }).getByRole('button', { name: String(players), exact: true }).click()
  await window.getByRole('button', { name: 'Enter', exact: true }).click()
}

/** The start screen with `count` players seated, Player 1 and Deck 1 first. */
export async function seatEveryone(page: Page, count: number): Promise<void> {
  await chooseGame(page, { players: count })
  for (let i = 0; i < count; i++) await seat(page, i, `Player ${i + 1}`, `Deck ${i + 1}`)
}

export async function startGame(page: Page, playerCount = 4, url: string | null = '/'): Promise<void> {
  await openStart(page, playerCount, url)
  await seatEveryone(page, playerCount)
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible()
}

/** Taps End turn, then waits out the 0.6 s after a pass in which it ignores taps (`once` in TapButton.svelte), so that the next tap counts. */
export async function passTurn(page: Page, name: string | RegExp = /^End turn/): Promise<void> {
  await page.getByRole('button', { name }).click()
  await page.waitForTimeout(600)
}

/** The menu in the middle of the table, then "Discard game" and its confirmation. */
export async function discardGame(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Menu' }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: /^Discard game/ }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Discard', exact: true }).click()
}

export async function mockScryfall(page: Page): Promise<void> {
  await page.route('https://cards.scryfall.io/**', route => route.abort())
  await page.route('https://api.scryfall.com/**', async route => {
    const url = new URL(route.request().url())
    const query = url.searchParams.get('q') ?? ''
    const isBackground = query.includes('type:background')
    const payload = isBackground
      ? {
          data: [
            {
              name: 'Agent of the Shadow Thieves',
              type_line: 'Legendary Enchantment — Background',
              oracle_text: 'Commander creatures you own have menace.',
              image_uris: {
                art_crop: 'https://cards.scryfall.io/art_crop/front/a/b/background.jpg',
              },
            },
          ],
        }
      : {
          data: [
            {
              name: 'Wilson, Refined Grizzly',
              type_line: 'Legendary Creature — Bear Warrior',
              oracle_text: 'Choose a Background',
              image_uris: {
                art_crop: 'https://cards.scryfall.io/art_crop/front/a/b/wilson.jpg',
              },
            },
          ],
        }

    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) })
  })
}

export async function expectNoPageOverflow(page: Page): Promise<void> {
  const dimensions = await page.evaluate(() => ({
    documentWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth,
    documentHeight: document.documentElement.scrollHeight,
    viewportHeight: window.innerHeight,
  }))
  expect(dimensions.documentWidth).toBeLessThanOrEqual(dimensions.viewportWidth)
  expect(dimensions.documentHeight).toBeLessThanOrEqual(dimensions.viewportHeight)
}

/**
 * Whether `target` is drawn on top at its middle, so nothing covers it: a list's sticky head once lay over a page opened above it (Norman).
 * What lies under an open page is inert, which a hit test passes through, so inert is lifted for the look.
 */
export const drawnOnTop = async (target: Locator): Promise<boolean> => {
  const box = (await target.boundingBox())!
  return target.evaluate((element, [x, y]) => {
    const inert = [...document.querySelectorAll<HTMLElement>('[inert]')]
    for (const part of inert) part.inert = false
    const hit = document.elementFromPoint(x, y)
    for (const part of inert) part.inert = true
    return element.contains(hit)
  }, [box.x + box.width / 2, box.y + box.height / 2])
}

/** The games in this phone's group database (the open group's records), as stored. */
export const savedGames = (page: Page) => savedRecords(page, 'games')

/**
 * The saved games once at least `least` are there: "Done" saves in the background, so a read right after it can find none (on CI it did). Use it after "Done" where a game is expected;
 * `savedGames` stays for reads that expect none or want the count at once.
 */
export async function savedGamesAfterDone(page: Page, least = 1) {
  await expect.poll(async () => (await savedGames(page)).length, { timeout: 15_000 }).toBeGreaterThanOrEqual(least)
  return savedGames(page)
}

/** The records of one kind (players, decks, games) in this phone's group database, as the replay worked them out. */
export async function savedRecords(page: Page, kind: 'players' | 'decks' | 'games'): Promise<Record<string, any>[]> {
  return page.evaluate(async kind => {
    const names = (await indexedDB.databases()).map(({ name }) => name ?? '').filter(name => /^deck-atlas-members-.+/.test(name))
    const idb = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(localStorage.getItem('deck-atlas-open-group') ?? names[0])
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const games = await new Promise<Record<string, unknown>[]>(resolve => {
      const request = idb.transaction('records').objectStore('records').index('kind').getAll(kind)
      request.onsuccess = () => resolve(request.result)
    })
    idb.close()
    return games
  }, kind)
}

/** The running game starts again with `life` each: a three-digit total, say (et-37). */
export async function startingLife(page: Page, life: number): Promise<void> {
  await page.evaluate(life => {
    const key = Object.keys(localStorage).find(name => name.endsWith('-running-game'))!
    const game = JSON.parse(localStorage.getItem(key)!)
    game.setup.startingLife = life
    localStorage.setItem(key, JSON.stringify(game))
  }, life)
  await page.reload()
}

/** In an open player window: "Actions", and there "Can't lose", "K.O.", "I win" or "We win". */
export async function action(page: Page, name: string): Promise<void> {
  await page.getByRole('dialog').getByRole('button', { name: 'Actions' }).click()
  await page.getByRole('dialog').getByRole('button', { name, exact: true }).click()
}

/** Opens the window of the player in `seat` and puts them out the way `how` says ("Gave up", "Empty library", "Card effect", "Other"). */
export async function knockOut(page: Page, seat: number, how: string): Promise<void> {
  await page.locator(`[data-player-id="${seat}"]`).getByRole('button', { name: /^Commander damage, poison and counters/ }).click()
  await action(page, 'K.O.')
  await page.getByRole('dialog').getByRole('button', { name: how, exact: true }).click()
}

/** Until everything that moves has come to rest. Rings turn for ever; the rest ends, or is cut off when its element goes. */
export const settled = (page: Page): Promise<unknown> =>
  page.evaluate(() =>
    Promise.allSettled(document.getAnimations().filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity).map(animation => animation.finished))
  )
