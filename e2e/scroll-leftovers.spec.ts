import { expect, type Page } from '@playwright/test'
import { FRIDAY, groupWith, records } from './atlas-group.js'
import { resize, wideFont } from './fit.js'
import { openGroup, openTab, phone, test } from './phones.js'
import { scrollProblems, SIZES, type Inner } from './scroll.js'

/*
 * The audit's scroll leftovers (et-44): S2 the map and its card, S10 a game, S13 the group's page and S16 the start screen's deck sheet
 * fit without scrolling where they nearly did; S8 Chronicle's head, S10 to S14 (a game, its note, the group's key, Planechase, About)
 * keep Back and the title at the top where they must scroll, also with a group of six players and 60 games.
 */
const SIX = ['Wren', 'Tobin', 'Isolde', 'Caspian', 'Fenn', 'Sorrel']
const BIG = records(SIX,
  SIX.flatMap(name => [0, 1, 2].map((i): [string, string, string, [number, number, number, number], number] => [name, `Krenko ${name} ${i}`, `Krenko ${i}`, [60, 0, 0, 40], 3])),
  Array.from({ length: 60 }, (_, i): [string[], number] => [[0, 1, 2, 3].map(k => `${SIX[(i + k) % 6].toLowerCase()}:${((i + k) % 6) * 3 + (i % 3)}`), i % 4]))
const ALL = SIZES.map(size => `${size.width} x ${size.height}`)
const TALL = ALL.filter(size => !size.endsWith('640'))

function leftovers(page: Page, big: boolean): Inner[] {
  const chronicle = page.locator('.chronicle')
  const game = page.getByRole('region', { name: 'Game' })
  const settings = page.locator('.settings-scroller')
  const settingsTop = () => [settings.locator('.top-bar .back'), settings.locator('.top-bar h2')]
  const openGame = async () => {
    await openTab(page, 'Chronicle')
    await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Games' }).click()
    const night = page.getByRole('button', { name: / games? / }).first()
    if ((await night.getAttribute('aria-expanded')) !== 'true') await night.click()
    await page.getByRole('button', { name: / won / }).first().click()
  }
  const topic = (name: string) => async () => {
    await openTab(page, 'Settings')
    await page.getByRole('list', { name: 'Topics' }).getByRole('button', { name }).click()
  }
  const back = () => settings.locator('.top-bar .back').click()
  return [
    ...(big ? [] : [{
      name: 'the map with its card',
      open: async () => {
        await openTab(page, 'Atlas')
        await page.getByRole('button', { name: 'Map', exact: true }).click()
      },
      close: () => page.getByRole('button', { name: 'List', exact: true }).click(),
      scroller: () => page.locator('.atlas .list'),
      keep: () => [],
      fitsAt: ALL,
    }, {
      name: 'the deck sheet',
      open: async () => {
        await openTab(page, 'Battlefield')
        await page.locator('[data-seat="0"]').click()
        await page.getByRole('dialog', { name: 'Who sits here?' }).getByRole('button', { name: 'Wren', exact: true }).click()
      },
      close: async () => {
        await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
        await page.locator('[data-seat="0"]').click()
        await page.getByRole('dialog').getByRole('button', { name: 'Empty this seat' }).click()
      },
      scroller: () => page.locator('.start .sheet'),
      keep: () => [],
      fitsAt: ALL,
    }, {
      name: 'the group’s page',
      open: openGroup,
      close: back,
      scroller: () => settings,
      keep: settingsTop,
      fitsAt: ALL,
    }] satisfies Inner[]),
    {
      name: 'Chronicle’s decks',
      open: async () => {
        await openTab(page, 'Chronicle')
        await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Decks' }).click()
      },
      close: async () => {},
      scroller: () => chronicle.locator('.ranking'),
      keep: () => [chronicle.getByRole('heading', { name: 'Chronicle' }), chronicle.getByRole('group', { name: 'Show' })],
    },
    {
      name: 'a game',
      open: openGame,
      close: () => game.locator('.top-bar .back').click(),
      scroller: () => game,
      keep: () => [game.locator('.top-bar .back'), game.locator('.top-bar h2')],
      fitsAt: TALL,
    },
    {
      name: 'a game, writing its note',
      open: async () => {
        await openGame()
        await game.locator('[data-part="note"]').getByRole('button', { name: /^(Add|Change)$/ }).click()
      },
      close: async () => {
        await game.locator('[data-part="note"]').getByRole('button', { name: 'Cancel' }).click()
        await game.locator('.top-bar .back').click()
      },
      scroller: () => game,
      keep: () => [game.locator('.top-bar .back'), game.locator('.top-bar h2')],
      typing: true,
    },
    {
      name: 'the group’s page with the key',
      open: async () => {
        await openGroup(page)
        await page.getByRole('button', { name: 'Show the key' }).click()
      },
      close: back,
      scroller: () => settings,
      keep: settingsTop,
    },
    {
      name: 'Planechase',
      open: async () => {
        await topic('Battlefield')()
        await page.getByRole('button', { name: /^Planechase/ }).click()
      },
      close: async () => {
        await back()
        await back()
      },
      scroller: () => settings,
      keep: settingsTop,
    },
    { name: 'About', open: topic('About'), close: back, scroller: () => settings, keep: settingsTop },
  ]
}

for (const [label, group, big] of [['Friday', FRIDAY, false], ['six players, 60 games', BIG, true]] as const) {
  test(`the scroll leftovers fit or keep their top (${label})`, async ({ browser }) => {
    test.setTimeout(180_000)
    const page = await phone(browser)
    await wideFont(page)
    await groupWith(page, group)
    const problems: string[] = []
    for (const size of SIZES) {
      await resize(page, size)
      for (const inner of leftovers(page, big)) {
        await inner.open(page)
        problems.push(...(await scrollProblems(page, inner, `${size.width} x ${size.height}`)))
        await inner.close(page)
      }
    }
    expect(problems).toEqual([])
  })
}
