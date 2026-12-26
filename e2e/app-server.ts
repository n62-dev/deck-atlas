import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname } from 'node:path'
import { filesOf, fillIn, readTemplate } from '../offline/vite-plugin.js'

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
}

/**
 * The files of version `version`, as a deploy leaves them: from the second on, the start page's stylesheet has another name and the old name is gone (build-5), and the worker is made for them as
 * in a build.
 */
function deployed(version: number): Map<string, Buffer | string> {
  let files = filesOf('dist')
  if (version > 1) {
    const start = files.find(file => file.name === 'index.html')!.content.toString()
    const [, style] = start.match(/href="\.\/(assets\/[^"]+)\.css"/)!
    files = files.map(({ name, content }) => ({
      name: name === `${style}.css` ? `${style}-v${version}.css` : name,
      content: name === 'index.html' ? Buffer.from(start.replaceAll(`${style}.css`, `${style}-v${version}.css`)) : content,
    }))
  }
  return new Map<string, Buffer | string>([...files.map(({ name, content }) => [name, content] as const), ['sw.js', fillIn(readTemplate(), files)]])
}

/**
 * Serves dist/ in a subfolder, and can publish a new version; `mixed`, that the start page came from yet another one, as from a deploy between two requests (build-8).
 */
export async function serveInSubfolder() {
  let version = 1
  let files = deployed(version)
  let mixed = false
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    if (!path.startsWith('/some/folder/')) return void response.writeHead(404).end()
    const file = path.slice('/some/folder/'.length) || 'index.html'
    let body = files.get(file)
    if (body === undefined) return void response.writeHead(404).end()
    if (file === 'index.html' && mixed) body = `${body}<!-- another version -->`
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain', 'cache-control': 'no-cache' })
    response.end(body)
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/some/folder/`,
    publishNewVersion: ({ mixed: isMixed = false } = {}) => {
      files = deployed(++version)
      mixed = isMixed
    },
    close: () => {
      server.closeAllConnections()
      server.close()
    },
  }
}
