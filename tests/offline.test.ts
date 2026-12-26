import { describe, expect, it } from 'vitest'
import { fillIn, readTemplate } from '../offline/vite-plugin.js'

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
    expect(fillIn(template, [file('a.js', '1')]).split('\n')[0]).not.toBe(fillIn(template, [file('b.js', '1')]).split('\n')[0])
  })

  it('fills in the real worker, and stops the build if it can’t', () => {
    expect(fillIn(readTemplate(), [file('index.html', '1')])).not.toMatch(/__VERSION__|__FILES__/)
    expect(() => fillIn(readTemplate().replace("'__VERSION__'", '"__VERSION__"'), [])).toThrow('__VERSION__')
    expect(() => fillIn(readTemplate().replace('__FILES__', 'FILES'), [])).toThrow('__FILES__')
  })
})
