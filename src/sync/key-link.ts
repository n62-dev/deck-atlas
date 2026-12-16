import { readKey } from './group-key'

/** The key as a link to the app, which its QR code holds. See "Group" in docs/data-and-sync.md. */

const JOIN = '#join='

/** `page` is any address of the app; the link keeps its folder. The key goes after '#', so it isn't sent to the host. */
export function keyLink(key: string, page: string): string {
  return new URL('./', page).href + JOIN + key.replaceAll(' ', '')
}

/**
 * The key in a scanned or pasted text: such a link, from any host, or the key alone. null if it has a typo or isn't one.
 */
export async function keyFromText(text: string): Promise<string | null> {
  const hash = text.indexOf('#')
  if (hash === -1) return readKey(text)
  const fragment = text.slice(hash).trim()
  return fragment.startsWith(JOIN) ? readKey(fragment.slice(JOIN.length).replaceAll('%20', ' ')) : null
}
