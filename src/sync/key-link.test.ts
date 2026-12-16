import { describe, expect, it } from 'vitest'
import { newKey } from './group-key'
import { keyFromText, keyLink } from './key-link'

describe('key link', () => {
  it('holds the key without spaces, after # in the app’s folder', async () => {
    const key = await newKey()
    const link = keyLink(key, 'https://atlas.n62.dev/?x=1#anything')

    expect(link).toBe(`https://atlas.n62.dev/#join=${key.replaceAll(' ', '')}`)
    expect(keyLink(key, 'http://127.0.0.1:4174/app/index.html')).toMatch(/^http:\/\/127\.0\.0\.1:4174\/app\/#join=[0-9a-f]{36}$/)
    expect(await keyFromText(link)).toBe(key)
  })

  it('reads a link from any host, with or without spaces, and the key alone', async () => {
    const key = await newKey()
    const bare = key.replaceAll(' ', '')

    expect(await keyFromText(`http://192.168.1.5:5173/#join=${bare}`)).toBe(key)
    expect(await keyFromText(`https://atlas.n62.dev/#join=${key.replaceAll(' ', '%20')}`)).toBe(key)
    expect(await keyFromText(`  https://atlas.n62.dev/#join=${key}\n`)).toBe(key)
    expect(await keyFromText(` ${key} `)).toBe(key)
    expect(await keyFromText(bare.toUpperCase().match(/.{4}/g)!.join('-'))).toBe(key)
  })

  it('refuses a typo, another hash and rubbish', async () => {
    const bare = (await newKey()).replaceAll(' ', '')
    const typo = bare.slice(0, 5) + (bare[5] === '0' ? '1' : '0') + bare.slice(6)

    expect(await keyFromText(`https://atlas.n62.dev/#join=${typo}`)).toBeNull()
    expect(await keyFromText(`https://atlas.n62.dev/#join=${bare.slice(1)}`)).toBeNull()
    expect(await keyFromText(`https://atlas.n62.dev/#other=${bare}`)).toBeNull()
    expect(await keyFromText(`https://atlas.n62.dev/?join=${bare}`)).toBeNull()
    expect(await keyFromText('https://example.com/')).toBeNull()
    expect(await keyFromText('WIFI:S:home;T:WPA;P:secret;;')).toBeNull()
    expect(await keyFromText('')).toBeNull()
  })
})
