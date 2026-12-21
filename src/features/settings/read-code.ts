const LONG_SIDE = 640
const PAUSE_MS = 125

/** The text of the QR code in this picture, or null if there is none. The decoder is loaded only now, so the app's start isn't slower; the service worker keeps it for offline use. */
export async function textOf(image: { width: number; height: number; data: Uint8ClampedArray | Uint8Array }): Promise<string | null> {
  const { default: decodeQR } = await import('qr/decode.js')
  try {
    return decodeQR(image)
  } catch {
    return null // No code in this picture.
  }
}

/**
 * Looks for a QR code in the camera's picture about eight times a second until `on.text` takes one (it says whether the text is a joining code; another code calls
 * `on.other` and the search goes on). Returns a function that stops it.
 */
export function readCode(video: HTMLVideoElement, on: { text(text: string): boolean; other(): void; failed(): void }): () => void {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  let stopped = false
  let timer: ReturnType<typeof setTimeout> | undefined

  async function look() {
    const { videoWidth: width, videoHeight: height } = video
    if (stopped || !width) return
    const scale = Math.min(1, LONG_SIDE / Math.max(width, height))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const text = await textOf(context.getImageData(0, 0, canvas.width, canvas.height))
    if (stopped || text === null) return
    if (on.text(text)) stopped = true
    else on.other()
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
