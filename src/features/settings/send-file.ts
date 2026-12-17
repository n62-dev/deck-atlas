/** Hands a file to the phone's share menu, or downloads it where there is none. */
export async function sendFile(text: string, name = 'deck-atlas'): Promise<void> {
  // .txt, because browsers refuse most other endings in the share menu.
  const file = new File([text], `${name}-${new Date().toLocaleDateString('sv')}.txt`, { type: 'text/plain' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] })
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return // closed the menu
    }
  }
  download(file)
}

function download(file: File) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  // Later, because some browsers only start reading it after the click.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}
