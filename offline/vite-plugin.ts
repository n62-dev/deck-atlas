import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/** Fills in a service worker with the files it must keep, and a version that changes when any of them does. */
export function fillIn(template: string, files: { name: string; content: Buffer }[]): string {
  const hash = createHash('sha256').update(template)
  for (const { name, content } of files) hash.update(`\n${name} ${content.length}\n`).update(content)
  // './' and not 'index.html', because some hosts redirect the latter and a redirect can't be used offline.
  const names = files.map(({ name }) => (name === 'index.html' ? './' : name))
  return template
    .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 16)))
    .replace("['__FILES__']", JSON.stringify(names))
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
        .filter(name => name !== '_headers' && name !== 'sw.js')
        .sort()
        .map(name => ({ name, content: readFileSync(join(dir, name)) }))
      const template = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8')
      writeFileSync(join(dir, 'sw.js'), fillIn(template, files))
    },
  }
}
