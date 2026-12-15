import { expect, test } from '@playwright/test'
import { build, type Rollup } from 'vite'

/*
 * No screen uses the database yet, and the unit tests run on an imitation of IndexedDB. This runs it in real browsers:
 * storing the private key, and signing inside a transaction, which browsers close as soon as they get the chance.
 */
const PARTS = ['database', 'edit', 'receive']

async function bundle(): Promise<string> {
  const result = await build({
    configFile: false,
    logLevel: 'error',
    build: { write: false, lib: { entry: 'all-parts', formats: ['es'] } },
    plugins: [{
      name: 'all-parts',
      resolveId: id => (id.endsWith('all-parts') ? 'all-parts' : null),
      load: id => (id === 'all-parts' ? PARTS.map(part => `export * from '${process.cwd()}/src/db/${part}.ts'`).join('\n') : null),
    }],
  })
  return (result as Rollup.RollupOutput[])[0].output[0].code
}

test('the database works in a real browser and survives a reload', async ({ page }) => {
  const code = await bundle()
  await page.route('**/database-test/', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await page.route('**/database-test/db.js', route => route.fulfill({ contentType: 'text/javascript', body: code }))
  await page.goto('/database-test/')

  const first = await page.evaluate(async () => {
    const { openDatabase, create, edit, receive } = await import(`${location.href}db.js`)
    const [a, b] = [await openDatabase('group', 'a'), await openDatabase('group', 'b')]
    const player = await create(a, 'players', { name: 'Ada' })
    const deck = await create(a, 'decks', { player, commander: 'Cog Regent' })
    const { added, broken } = await receive(b, JSON.parse(JSON.stringify(await a.changes.toArray())))
    await edit(b, deck, { bracket: 5 })
    return { deck, added: added.length, broken }
  })
  expect(first).toMatchObject({ added: 2, broken: 0 })

  await page.reload()
  const afterReload = await page.evaluate(async deck => {
    const { openDatabase, receive, edit } = await import(`${location.href}db.js`)
    const [a, b] = [await openDatabase('group', 'a'), await openDatabase('group', 'b')]
    await edit(b, deck, { label: 'Engine' })
    const { changed, broken } = await receive(a, await b.changes.toArray())
    const { bracket, label } = await a.decks.get(deck)
    return { changed, broken, bracket, label }
  }, first.deck)
  expect(afterReload).toEqual({ changed: [first.deck], broken: 0, bracket: 5, label: 'Engine' })
})
