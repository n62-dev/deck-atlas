import { describe, expect, it } from 'vitest'
import { newPairCode, pairLink, readPairLink } from '../../crypto/joining'
import { qrModules } from './qr-code'
import { textOf } from './read-code'

/** The code as camera pixels: black on white, `scale` pixels a square, with a grey frame round it as a camera sees it. */
function picture(modules: boolean[][], scale: number, frame = 0) {
  const size = modules.length * scale + frame * 2
  const data = new Uint8ClampedArray(size * size * 4).fill(255)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [row, column] = [Math.floor((y - frame) / scale), Math.floor((x - frame) / scale)]
      const inside = row >= 0 && column >= 0 && row < modules.length && column < modules.length
      const value = !inside ? 128 : modules[row][column] ? 0 : 255
      data.set([value, value, value, 255], (y * size + x) * 4)
    }
  return { width: size, height: size, data }
}

describe('reading a joining code from the camera', () => {
  it('gives the text of the code, which holds the pair code', async () => {
    const code = newPairCode({ suite: 1 }, 'A'.repeat(43))
    const text = await textOf(picture(qrModules(pairLink(code, 'https://atlas.n62.dev/')), 4, 30))
    expect(readPairLink(text!)).toEqual(code)
  })

  it('gives null for a picture without a code', async () => {
    expect(await textOf({ width: 64, height: 64, data: new Uint8ClampedArray(64 * 64 * 4).fill(200) })).toBeNull()
  })

  it('gives the text of any other code too, which the screen then refuses as not a joining code', async () => {
    const text = await textOf(picture(qrModules('https://example.com/'), 4))
    expect(text).toBe('https://example.com/')
    expect(readPairLink(text!)).toBeNull()
  })
})
