import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { build, type Rollup } from 'vite'

/*
 * No screen uses the database yet, and the unit tests run on an imitation of IndexedDB. This runs it in real browsers:
 * storing the private key, and signing inside a transaction, which browsers close as soon as they get the chance.
 */
const PARTS = ['database', 'edit', 'receive', 'import-old']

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
  const backup = await readFile('tests/old-page/made-up-backup.json', 'utf8')

  const first = await page.evaluate(async json => {
    const { openDatabase, importOldBackup, receive, edit } = await import(`${location.href}db.js`)
    const [a, b] = [await openDatabase('group', 'a'), await openDatabase('group', 'b')]
    const imported = await importOldBackup(a, json)
    const again = await importOldBackup(a, json)
    const received = await receive(b, JSON.parse(JSON.stringify(await a.changes.toArray())))
    await edit(b, 'old/decks//ada--engine', { bracket: 5 })
    return { imported: imported.added.length, again: again.added.length, received: received.added.length, broken: received.broken }
  }, backup)
  expect(first).toEqual({ imported: 18, again: 0, received: 18, broken: 0 })

  await page.reload()
  const afterReload = await page.evaluate(async () => {
    const { openDatabase, receive, edit } = await import(`${location.href}db.js`)
    const [a, b] = [await openDatabase('group', 'a'), await openDatabase('group', 'b')]
    await edit(b, 'old/decks//ada--engine', { label: 'Engine' })
    const { changed, broken } = await receive(a, await b.changes.toArray())
    const { bracket, label } = await a.decks.get('old/decks//ada--engine')
    return { changed, broken, bracket, label }
  })
  expect(afterReload).toEqual({ changed: ['old/decks//ada--engine'], broken: 0, bracket: 5, label: 'Engine' })
})
