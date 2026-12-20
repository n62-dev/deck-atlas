import { toHex } from '../../src/sync/bytes'

/** The group's secret, and what is worked out from it. See "Group" in docs/data-and-sync.md. */

const SECRET_LENGTH = 32
const CHECK_LENGTH = 4

/** A new key, as it is shown: 128 random bits and a check, in groups of four. */
export async function newKey(): Promise<string> {
  return withCheck(toHex(crypto.getRandomValues(new Uint8Array(SECRET_LENGTH / 2))))
}

/** What someone typed or pasted, as a key. null if it has a typo or isn't one. */
export async function readKey(typed: string): Promise<string | null> {
  const letters = typed.toLowerCase().replace(/[\s-]/g, '')
  if (!/^[0-9a-f]+$/.test(letters) || letters.length !== SECRET_LENGTH + CHECK_LENGTH) return null
  const key = await withCheck(letters.slice(0, SECRET_LENGTH))
  return key.replaceAll(' ', '') === letters ? key : null
}

/** Not secret. It only tells groups apart. */
export async function groupId(key: string): Promise<string> {
  return toHex(await digest(`group ${key}`)).slice(0, 16)
}

/** Where the group's phones meet to connect. Unlike the id it isn't in the file, so only the group knows it. */
export async function roomName(key: string): Promise<string> {
  return toHex(await digest(`room ${key}`)).slice(0, 32)
}

export async function encryptionKey(key: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', await digest(`encryption ${key}`), 'AES-GCM', false, ['encrypt', 'decrypt'])
}

async function withCheck(secret: string): Promise<string> {
  const check = toHex(await digest(`check ${secret}`)).slice(0, CHECK_LENGTH)
  return (secret + check).match(/.{4}/g)!.join(' ')
}

async function digest(text: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
}
