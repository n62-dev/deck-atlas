import { describe, expect, it } from 'vitest'
import { fillIn } from '../offline/vite-plugin.js'

const template = "const VERSION = '__VERSION__'\nconst FILES = { __FILES__: '' }"
const file = (name: string, content: string) => ({ name, content: Buffer.from(content) })

describe('service worker build', () => {
  it('lists every file with its SHA-256, the start page under its folder address', () => {
    // As `printf 1 | openssl dgst -sha256 -binary | base64` gives them.
    expect(fillIn(template, [file('assets/a.js', '1'), file('index.html', '2')])).toContain(
      'const FILES = {"assets/a.js":"sha256-a4ayc/80/OGda4BO/1o/V0etpOqiLx1JwB5S3beHW0s=","./":"sha256-1HNeOiZeFu7gP1lxi5tdAwGcB9i2xR+Q2jpmbuwTqzU="}'
    )
  })

  it('changes its version when any file or the worker changes, and only then', () => {
    const build = (content: string, code = template) => fillIn(code, [file('icons/icon.svg', content)])

    expect(build('a')).toBe(build('a'))
    expect(build('a')).not.toBe(build('b'))
    expect(build('a').split('\n')[0]).not.toBe(build('a', `${template}\n// changed`).split('\n')[0])
  })
})
