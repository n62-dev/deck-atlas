import { expect, test, type Page } from '@playwright/test'
import { knockOut, passTurn, pickByHand, savedGames, savedGamesAfterDone, startGame, startWith } from './helpers.js'

test.use({ serviceWorkers: 'block' })

const tile = (page: Page, seat: number) => page.locator(`[data-player-id="${seat}"]`)
const life = (page: Page, seat: number) => tile(page, seat).locator('[data-life-total]')
const field = (page: Page, seat: number) => tile(page, seat).getByRole('button', { name: /^Commander damage, poison and counters/ })
const end = (page: Page) => page.getByRole('region', { name: 'End of the game' })
const done = (page: Page) => page.getByRole('button', { name: 'Done', exact: true })
const menu = (page: Page) => page.getByRole('dialog', { name: 'Menu' })
const window = (page: Page, name: string) => page.getByRole('dialog', { name })

test('a whole game of four: turns, hits, knock-outs, the winning move and Done', async ({ page }) => {
  // Player 2 goes first, clockwise, picked as at a real table.
  await pickByHand(page)
  await startGame(page, 4)
  await startWith(page, 1)
  for (let turn = 0; turn < 5; turn++) await passTurn(page)

  const minus = page.getByRole('button', { name: "Decrease Player 1's life" })
  await minus.click()
  await minus.click()
  await minus.click()
  await expect(life(page, 0)).toHaveText('37')

  // The monarch is only an aid at the table.
  await field(page, 3).click()
  await window(page, 'Player 4').getByRole('button', { name: /Monarch/ }).click()
  await page.getByRole('button', { name: 'Close' }).click()

  await knockOut(page, 2, 'Card effect')
  await knockOut(page, 1, 'Empty library')
  await expect(end(page)).toBeHidden()
  await expect(tile(page, 2).getByRole('group', { name: /Player 3, out in turn/ })).toBeVisible()
  await knockOut(page, 0, 'Gave up')

  // The last one standing wins without anyone asking.
  await expect(end(page).getByRole('heading', { name: 'Player 4 wins' })).toBeVisible()
  await expect(end(page).locator('header p')).toHaveText('Deck 4')
  const places = end(page).getByRole('listitem')
  await expect(places).toHaveCount(4)
  await expect(places.nth(0)).toContainText('1st Player 4Deck 4')
  await expect(places.nth(1)).toContainText('2nd Player 1')
  await expect(places.nth(2)).toContainText('3rd Player 2')
  await expect(places.nth(3)).toContainText('4th Player 3')
  await expect(places.nth(3)).toContainText('card effect')
  // How the last one went out says how it was won; the rest is up to the winner.
  await expect(end(page).getByRole('button', { name: 'Gave up', exact: true })).toHaveAttribute('aria-pressed', 'true')

  const turns = Number(await end(page).locator('.turns b').textContent())
  await end(page).getByRole('button', { name: 'One turn more' }).click()
  await end(page).getByRole('textbox', { name: 'Winning move' }).fill('  Ten Shocks  ')
  await end(page).getByRole('button', { name: 'Combo', exact: true }).click()
  await end(page).getByRole('textbox', { name: /Description/ }).fill('Close one.\nSecond line.')
  await done(page).click()

  // Back at the start screen with the same table, and the game is saved.
  await expect(page.getByRole('button', { name: 'Start game' })).toBeEnabled()
  await expect(page.locator('[data-seat="3"]')).toContainText('same as last game')
  const [game, ...more] = await savedGamesAfterDone(page)
  expect(more).toHaveLength(0)
  expect(game).toMatchObject({
    playedAt: expect.any(Number), endedAt: expect.any(Number), turns: turns + 1, startingLife: 40, planechase: false, turnOrderBalance: false,
    winningMove: 'Ten Shocks', winningMoveType: 'combo', note: 'Close one.\nSecond line.', deletedAt: null,
    result: { type: 'free-for-all', winners: [3], firstSeat: 1, direction: 'clockwise' },
  })
  expect(game.result.seats.map((seat: { side: number }) => seat.side)).toEqual([0, 1, 2, 3])
  const kinds = game.timeline.map((entry: { kind: string }) => entry.kind)
  expect(kinds).toContain('life')
  expect(kinds.filter((kind: string) => kind === 'knock-out')).toHaveLength(3)
  expect(kinds).not.toContain('marker')
  expect(game.timeline.filter((entry: { kind: string }) => entry.kind === 'next-turn')).toHaveLength(5)
})

test('Back to game takes the last knock-out back, and the game can end again', async ({ page }) => {
  await startGame(page, 3)
  await knockOut(page, 1, 'Gave up')
  await knockOut(page, 2, 'Other')
  await expect(end(page).getByRole('heading', { name: 'Player 1 wins' })).toBeVisible()

  await end(page).getByRole('button', { name: 'Back to game' }).click()
  await expect(end(page)).toBeHidden()
  await expect(tile(page, 2).getByRole('group')).toBeHidden()
  await expect(tile(page, 1).getByRole('group', { name: /out in turn/ })).toBeVisible()
  expect(await savedGames(page)).toHaveLength(0)

  // Player 3 is in again, so the game goes on until someone else is out.
  await knockOut(page, 0, 'Gave up')
  await expect(end(page).getByRole('heading', { name: 'Player 3 wins' })).toBeVisible()
})

test('Back to game keeps the typed move, its type and the description for the next ending; Start over clears them', async ({ page }) => {
  const move = () => end(page).getByRole('textbox', { name: 'Winning move' })
  const description = () => end(page).getByRole('textbox', { name: /Description/ })
  const combo = () => end(page).getByRole('button', { name: 'Combo', exact: true })
  await startGame(page, 3)
  await knockOut(page, 1, 'Other')
  await knockOut(page, 2, 'Other')
  await move().fill('Thassa\'s Oracle')
  await combo().click()
  await description().fill('Typed before Back to game')
  await end(page).getByRole('button', { name: 'Back to game' }).click()
  await expect(end(page)).toBeHidden()

  // Ended again another way, by someone saying so.
  await field(page, 0).click()
  await page.getByRole('button', { name: 'I win' }).click()
  await window(page, 'Player 1').getByRole('button', { name: 'Yes, I won' }).click()
  await expect(end(page).getByRole('heading', { name: 'Player 1 wins' })).toBeVisible()
  await expect(move()).toHaveValue('Thassa\'s Oracle')
  await expect(combo()).toHaveAttribute('aria-pressed', 'true')
  await expect(description()).toHaveValue('Typed before Back to game')

  await end(page).getByRole('button', { name: 'Back to game' }).click()
  await page.getByRole('button', { name: 'Menu' }).click()
  await menu(page).getByRole('button', { name: /^Start over/ }).click()
  await menu(page).getByRole('button', { name: 'Start over', exact: true }).click()
  await knockOut(page, 1, 'Other')
  await knockOut(page, 2, 'Other')
  await expect(end(page).getByRole('heading', { name: 'Player 1 wins' })).toBeVisible()
  await expect(move()).toHaveValue('')
  await expect(combo()).toHaveAttribute('aria-pressed', 'false')
  await expect(description()).toHaveValue('')
})

test('a draw: the menu ends the game for everyone still in', async ({ page }) => {
  await startGame(page, 4)
  await knockOut(page, 3, 'Other')
  await page.getByRole('button', { name: 'Menu' }).click()
  await menu(page).getByRole('button', { name: /^End game/ }).click()
  await expect(menu(page).getByRole('button', { name: 'Player 4' })).toHaveCount(0)
  await menu(page).getByRole('button', { name: 'Draw', exact: true }).click()

  await expect(end(page).getByRole('heading', { name: 'Draw' })).toBeVisible()
  await expect(end(page).getByText('Player 1, Player 2 and Player 3')).toBeVisible()
  await expect(end(page).getByRole('listitem')).toHaveText([/^= Player 1.*draw/, /^= Player 2.*draw/, /^= Player 3.*draw/, /^4th Player 4/])
  await expect(end(page).getByText('How it ended')).toBeVisible()
  await done(page).click()

  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
  const [game] = await savedGamesAfterDone(page)
  expect(game.result.winners).toEqual([0, 1, 2])
  expect(game.winningMoveType).toBeNull()
})

test('"I win" asks first, ends the game for everyone and shares second place', async ({ page }) => {
  await startGame(page, 4)
  await knockOut(page, 3, 'Gave up')
  await field(page, 1).click()
  await page.getByRole('button', { name: 'I win' }).click()
  await expect(window(page, 'Player 2').getByText('Player 2 wins the game')).toBeVisible()
  await window(page, 'Player 2').getByRole('button', { name: 'Not yet' }).click()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(end(page)).toBeHidden()

  await field(page, 1).click()
  await page.getByRole('button', { name: 'I win' }).click()
  await window(page, 'Player 2').getByRole('button', { name: 'Yes, I won' }).click()
  await expect(end(page).getByRole('heading', { name: 'Player 2 wins' })).toBeVisible()
  await expect(end(page).getByRole('listitem')).toHaveText([/^1st Player 2/, /^2nd Player 1.*still in, shared place/, /^2nd Player 3.*still in, shared place/, /^4th Player 4.*gave up/])
  // Nobody was knocked out by the last entry, so the winning move is the winner's to say.
  await expect(end(page).getByRole('button', { name: /^(Poison|Gave up)/ }).first()).toHaveAttribute('aria-pressed', 'false')

  // Back to game keeps everything as it was, Player 4 still out.
  await end(page).getByRole('button', { name: 'Back to game' }).click()
  await expect(tile(page, 3).getByRole('group', { name: /out in turn/ })).toBeVisible()
  await expect(tile(page, 0).getByRole('group')).toBeHidden()
})

test('the result can be changed on the end screen, and there is always a winner', async ({ page }) => {
  await startGame(page, 3)
  await knockOut(page, 2, 'Other')
  await knockOut(page, 1, 'Other')
  await expect(end(page).getByRole('heading', { name: 'Player 1 wins' })).toBeVisible()

  await end(page).getByRole('button', { name: 'Change result' }).click()
  const chip = (name: string) => end(page).locator('.change').getByRole('button', { name, exact: true })
  await chip('Player 1').click() // the only winner stays
  await expect(chip('Player 1')).toHaveAttribute('aria-pressed', 'true')
  await chip('Player 2').click()
  await expect(end(page).getByRole('heading', { name: 'Draw' })).toBeVisible()
  await chip('Player 1').click()
  await expect(end(page).getByRole('heading', { name: 'Player 2 wins' })).toBeVisible()
  await end(page).getByRole('button', { name: 'Close' }).click()
  await done(page).click()

  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
  expect((await savedGamesAfterDone(page))[0].result.winners).toEqual([1])
})

test('a reload on the end screen loses nothing, and Done still saves the game once', async ({ page }) => {
  await startGame(page, 3)
  await knockOut(page, 1, 'Empty library')
  await knockOut(page, 2, 'Other')
  await end(page).getByRole('textbox', { name: 'Winning move' }).fill('Library of Leng')
  await end(page).getByRole('textbox', { name: /Description/ }).fill('Wrote this before the reload')
  await end(page).getByRole('button', { name: 'One turn more' }).click()
  const turns = await end(page).locator('.turns b').textContent()

  await page.reload()
  await expect(end(page).getByRole('heading', { name: 'Player 1 wins' })).toBeVisible()
  await expect(end(page).locator('header p')).toHaveText('Deck 1')
  await expect(end(page).getByRole('textbox', { name: 'Winning move' })).toHaveValue('Library of Leng')
  await expect(end(page).getByRole('textbox', { name: /Description/ })).toHaveValue('Wrote this before the reload')
  await expect(end(page).locator('.turns b')).toHaveText(turns!)
  expect(await savedGames(page)).toHaveLength(0)

  await done(page).click()
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Deck Atlas' })).toBeVisible() // no game runs, so the app opens at home
  const games = await savedGamesAfterDone(page)
  expect(games).toHaveLength(1)
  expect(games[0]).toMatchObject({ winningMove: 'Library of Leng', note: 'Wrote this before the reload', turns: Number(turns) })
})

test('tapping Done twice saves the game once', async ({ page }) => {
  await startGame(page, 3)
  await knockOut(page, 1, 'Other')
  await knockOut(page, 2, 'Other')
  await expect(end(page)).toBeVisible()
  await page.waitForTimeout(500)
  // Two taps in the same instant, before the first one has finished.
  await done(page).evaluate((button: HTMLElement) => { button.click(); button.click() })
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible()
  expect(await savedGames(page)).toHaveLength(1)
})

test('if saving fails the screen says so, the game stays, and Done can be tried again', async ({ page }) => {
  await startGame(page, 3)
  await knockOut(page, 1, 'Other')
  await knockOut(page, 2, 'Other')
  await end(page).getByRole('textbox', { name: 'Winning move' }).fill('Still here')
  await page.evaluate(() => {
    const w = window as unknown as { saveFails: boolean }
    w.saveFails = true
    for (const method of ['add', 'put'] as const) {
      const original = IDBObjectStore.prototype[method]
      IDBObjectStore.prototype[method] = function (...args: Parameters<typeof original>) {
        if (w.saveFails) throw new DOMException('The disk is full', 'QuotaExceededError')
        return original.apply(this, args)
      }
    }
  })

  await page.waitForTimeout(500)
  await done(page).click()
  await expect(end(page).getByRole('alert')).toContainText('Not saved')
  await expect(end(page).getByRole('textbox', { name: 'Winning move' })).toHaveValue('Still here')
  await expect(done(page)).toBeEnabled()
  await page.reload()
  await expect(end(page).getByRole('heading', { name: 'Player 1 wins' })).toBeVisible()
  expect(await savedGames(page)).toHaveLength(0)
})

test('the tap that ends the game does not land on the end screen', async ({ page }) => {
  await startGame(page, 3)
  await knockOut(page, 1, 'Other')
  await field(page, 2).click()
  await page.getByRole('button', { name: 'K.O.' }).click()
  // Tapping "Other" ends the game; right after that nothing on the end screen takes a tap yet, and a moment later it does.
  const takesTaps = await page.evaluate(async () => {
    const pill = [...document.querySelectorAll<HTMLElement>('[role=dialog] button')].find(button => button.textContent?.trim() === 'Other')!
    pill.click()
    const answer = async () => {
      await new Promise(resolve => setTimeout(resolve, 60))
      const button = [...document.querySelectorAll<HTMLElement>('.end footer button')].find(other => other.textContent?.trim() === 'Done')!
      const box = button.getBoundingClientRect()
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === button
    }
    const early = await answer()
    await new Promise(resolve => setTimeout(resolve, 500))
    return { early, later: await answer() }
  })
  expect(takesTaps).toEqual({ early: false, later: true })
})

test('a player who is out gets a gravestone with the symbol of what did it, and can come back in', async ({ page }) => {
  await startGame(page, 4)
  await knockOut(page, 2, 'Empty library')
  const grave = tile(page, 2).getByRole('group', { name: /Player 3, out in turn 1, empty library/ })
  await expect(grave).toBeVisible()
  await expect(grave.locator('.stone svg')).toBeVisible()
  await expect(grave.locator('.epitaph p')).not.toBeEmpty()
  await expect(grave.locator('.epitaph p')).toBeVisible()
  const line = await grave.locator('.epitaph p').textContent()
  await page.reload()
  await expect(tile(page, 2).locator('.epitaph p')).toHaveText(line!)

  await grave.getByRole('button', { name: 'Back in' }).click()
  await expect(grave).toBeHidden()
  await expect(life(page, 2)).toHaveText('40')
})

test('a big hit that someone gains later in the turn, after the knock-out, changes the line on the gravestone; Undo and the next turn’s gains don’t', async ({ page }) => {
  await pickByHand(page)
  await startGame(page, 4)
  await startWith(page, 0)
  // Player 3 was down to 10 and loses all of it in Player 2's turn.
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(name => name.endsWith('-running-game'))!
    const game = JSON.parse(localStorage.getItem(key)!)
    const at = Date.now()
    game.timeline.push({ at, kind: 'life', seat: 2, delta: -30 }, { at, kind: 'next-turn' }, { at, kind: 'life', seat: 2, delta: -10 }, { at, kind: 'knock-out', seat: 2, how: 'life' })
    localStorage.setItem(key, JSON.stringify(game))
  })
  await page.reload()
  const line = tile(page, 2).locator('.epitaph p')
  const devoured = /^(Devoured|Feasted on|A meal|Fed to a wurm|Consumed|Life taken by|Strength for|Reaped|Harvested|Life claimed|Cut down)/
  const gain = async () => {
    for (let tap = 0; tap < 10; tap++) await page.getByRole('button', { name: "Increase Player 1's life" }).click()
  }
  const trampled = /^(Trampled|Overrun|Crushed|Flattened|Run down)/
  await expect(line).toHaveText(trampled)
  await gain()
  await expect(life(page, 0)).toHaveText('50')
  await expect(line).toHaveText(devoured)
  await page.getByRole('button', { name: 'Menu' }).click()
  await menu(page).getByRole('button', { name: 'Undo' }).click()
  await expect(line).toHaveText(trampled)
  await menu(page).getByRole('button', { name: 'Close' }).click()
  await passTurn(page)
  await gain()
  await expect(line).toHaveText(trampled)
})

test('the description grows with its text up to 40 % of the screen, then scrolls inside, also after a reload; Done stays on screen', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 840 })
  const description = () => end(page).getByRole('textbox', { name: /Description/ })
  const height = () => description().evaluate(field => field.getBoundingClientRect().height)
  await startGame(page, 3)
  await knockOut(page, 1, 'Other')
  await knockOut(page, 2, 'Other')
  const empty = await height()

  await description().fill('One\nTwo\nThree\nFour\nFive\nSix')
  const six = await height()
  expect(six).toBeGreaterThan(empty + 40)
  expect(await description().evaluate(field => field.scrollHeight <= field.clientHeight + 1)).toBe(true)

  // Typed at the end, a line more doesn't throw the page back up.
  await description().focus()
  await end(page).evaluate(box => (box.scrollTop = box.scrollHeight))
  const top = await end(page).evaluate(box => box.scrollTop)
  expect(top).toBeGreaterThan(100)
  await page.keyboard.press('End')
  await page.keyboard.type('\nSeven')
  expect(await end(page).evaluate(box => box.scrollTop)).toBeGreaterThanOrEqual(top - 1)
  expect(await height()).toBeGreaterThan(six)

  const long = Array.from({ length: 40 }, (_, line) => `Line ${line + 1}`).join('\n')
  await description().fill(long)
  expect(Math.round(await height())).toBe(Math.round(840 * 0.4))
  expect(await description().evaluate(field => field.scrollHeight > field.clientHeight)).toBe(true)
  await expect(done(page)).toBeInViewport()

  await page.reload()
  await expect(description()).toHaveValue(long)
  expect(Math.round(await height())).toBe(Math.round(840 * 0.4))
  await description().fill('Short again')
  expect(await height()).toBe(empty)
})
