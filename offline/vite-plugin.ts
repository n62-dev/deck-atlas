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
  return template
    .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 16)))
    .replace("{ __FILES__: '' }", JSON.stringify(Object.fromEntries(list)))
}

/** Writes dist/sw.js after every build. */
export function offline(): Plugin {
  return {
    name: 'deck-atlas-offline',
    apply: 'build',
    writeBundle({ dir = 'dist' }) {
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => join(entry.parentPath, entry.name).slice(join(dir, '/').length))
        .filter(name => name !== 'sw.js')
        .sort()
        .map(name => ({ name, content: readFileSync(join(dir, name)) }))
      const template = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8')
      writeFileSync(join(dir, 'sw.js'), fillIn(template, files))
    },
  }
}
