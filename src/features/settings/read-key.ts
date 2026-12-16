import { keyFromText } from '../../sync/key-link'

const LONG_SIDE = 640
const PAUSE_MS = 125

/**
 * Looks for a QR code in the camera's picture about eight times a second until one holds a group key. Another code calls `other`
 * and it keeps looking. The decoder is loaded only now, so it doesn't slow down the app's start; the service worker keeps it for
 * offline use. Returns a function that stops it.
 */
export function readKey(video: HTMLVideoElement, on: { key(key: string): void; other(): void; failed(): void }): () => void {
  const decoder = import('qr/decode.js')
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined

  async function look() {
    const { default: decodeQR } = await decoder
    const { videoWidth: width, videoHeight: height } = video
    if (stopped || !width) return
    const scale = Math.min(1, LONG_SIDE / Math.max(width, height))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    let text: string
    try {
      text = decodeQR(context.getImageData(0, 0, canvas.width, canvas.height))
    } catch {
      return // No code in this picture.
    }
    const key = await keyFromText(text)
    if (stopped) return
    if (key === null) on.other()
    else {
      stopped = true
      on.key(key)
    }
  }

  function lookAgain() {
    look().then(
      () => {
        if (!stopped) timer = setTimeout(lookAgain, PAUSE_MS)
      },
      error => {
        console.error(error)
        on.failed()
      }
    )
  }

  lookAgain()
  return () => {
    stopped = true
    clearTimeout(timer)
  }
}
