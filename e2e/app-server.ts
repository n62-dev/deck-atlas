import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
}

/**
 * Serves dist/ in a subfolder, and can pretend that a new version was published; `mixed`, that the start page came from yet another one,
 * as from a deploy between two requests (build-8).
 */
export async function serveInSubfolder() {
  let version = 1
  let mixed = false
  const server = createServer(async (request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    if (!path.startsWith('/some/folder/')) return void response.writeHead(404).end()
    const file = path.slice('/some/folder/'.length) || 'index.html'
    try {
      let body: Buffer | string = await readFile(join('dist', file))
      if (file === 'sw.js') body = `${body}\n// version ${version}`
      if (file === 'index.html' && mixed) body = `${body}<!-- another version -->`
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain', 'cache-control': 'no-cache' })
      response.end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/some/folder/`,
    publishNewVersion: ({ mixed: isMixed = false } = {}) => {
      version++
      mixed = isMixed
    },
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}
