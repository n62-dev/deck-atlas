import decodeQR from 'qr/decode.js'
import { describe, expect, it } from 'vitest'
import { newKey } from '../../sync/group-key'
import { keyFromText, keyLink } from '../../sync/key-link'
import { qrModules, svgPath } from './qr-code'

/** The code as camera pixels: black on white, `scale` pixels a square. */
function picture(modules: boolean[][], scale: number) {
  const size = modules.length * scale
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const value = modules[Math.floor(y / scale)][Math.floor(x / scale)] ? 0 : 255
      data.set([value, value, value, 255], (y * size + x) * 4)
    }
  return { width: size, height: size, data }
}

describe('QR code of the key', () => {
  it('is read back by the decoder the scanner uses', async () => {
    const key = await newKey()
    const link = keyLink(key, 'https://atlas.n62.dev/')
    const modules = qrModules(link)

    expect(decodeQR(picture(modules, 4))).toBe(link)
    expect(await keyFromText(decodeQR(picture(modules, 4)))).toBe(key)
  })

  it('has a white quiet zone of four squares', () => {
    const modules = qrModules('https://atlas.n62.dev/#join=0123')
    const border = [...modules.slice(0, 4), ...modules.slice(-4)].flat().concat(modules.flatMap(row => [...row.slice(0, 4), ...row.slice(-4)]))

    expect(border.every(dark => !dark)).toBe(true)
    expect(modules[4][4]).toBe(true)
  })

  it('draws every dark square once', () => {
    expect(svgPath([[false, true], [true, false]])).toBe('M1 0h1v1h-1zM0 1h1v1h-1z')
  })
})
