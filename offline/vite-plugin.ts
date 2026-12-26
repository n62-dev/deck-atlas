import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/** Fills in a service worker with the files it must keep, each with its SHA-256 to check it by, and a version that changes when any of them does. */
export function fillIn(template: string, files: { name: string; content: Buffer }[]): string {
  const hash = createHash('sha256').update(template)
  for (const { name, content } of files) hash.update(`\n${name} ${content.length}\n`).update(content)
  // './' and not 'index.html', because some hosts redirect the latter and a redirect can't be used offline.
  const list = files.map(({ name, content }) => [
    name === 'index.html' ? './' : name,
    `sha256-${createHash('sha256').update(content).digest('base64')}`,
  ])
  // A function as the replacement, as `$` in a text would mean something. A worker without its list or version must not be shipped.
  const put = (text: string, place: string, value: unknown) => {
    if (text.split(place).length !== 2) throw new Error(`The service worker must have ${place} once`)
    return text.replace(place, () => JSON.stringify(value))
  }
  return put(put(template, "'__VERSION__'", hash.digest('hex').slice(0, 16)), "{ __FILES__: '' }", Object.fromEntries(list))
}

export const readTemplate = (): string => readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8')

/** Every file of a build but the worker itself. */
export const filesOf = (dir: string): { name: string; content: Buffer }[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => join(entry.parentPath, entry.name).slice(join(dir, '/').length))
    .filter(name => name !== 'sw.js')
    .sort()
    .map(name => ({ name, content: readFileSync(join(dir, name)) }))

/** Writes dist/sw.js after every build. */
export function offline(): Plugin {
  return {
    name: 'deck-atlas-offline',
    apply: 'build',
    writeBundle({ dir = 'dist' }) {
      writeFileSync(join(dir, 'sw.js'), fillIn(readTemplate(), filesOf(dir)))
    },
  }
}
