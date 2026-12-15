import { canonical, type Change } from './changes'

/** Signs changes, so nobody can make one in another phone's name. ECDSA P-256 through Web Crypto. */

const KEY = { name: 'ECDSA', namedCurve: 'P-256' }
const SIGNATURE = { name: 'ECDSA', hash: 'SHA-256' }

/** A new identity for this installation. The private key can be used but not read. */
export async function newDevice(): Promise<{ device: string; privateKey: CryptoKey }> {
  const { publicKey, privateKey } = await crypto.subtle.generateKey(KEY, false, ['sign', 'verify'])
  return { device: toText(await crypto.subtle.exportKey('raw', publicKey)), privateKey }
}

export async function sign(change: Omit<Change, 'signature'>, privateKey: CryptoKey, group: string): Promise<Change> {
  const signature = await crypto.subtle.sign(SIGNATURE, privateKey, signedPart(change, group))
  return { ...change, signature: toText(signature) }
}

/** Returns a check for changes of this group. It reads each device's key only once. */
export function signatureCheck(group: string): (change: Change) => Promise<boolean> {
  const keys = new Map<string, Promise<CryptoKey>>()
  const keyOf = (device: string) => {
    const key = keys.get(device) ?? importKey(device)
    keys.set(device, key)
    return key
  }
  return async change => {
    try {
      return await crypto.subtle.verify(
        SIGNATURE, await keyOf(change.device), toBytes(change.signature), signedPart(change, group)
      )
    } catch {
      return false // the device or the signature isn't even a key or base64
    }
  }
}

async function importKey(device: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', toBytes(device), KEY, false, ['verify'])
}

/** All fields and the group's id, so a change can't be altered or moved to another group. */
function signedPart(change: Omit<Change, 'signature'>, group: string): Uint8Array<ArrayBuffer> {
  const { id, device, seq, time, imported, record, field, value, replaces, schema } = change
  return new TextEncoder().encode(
    canonical([group, id, device, seq, time, imported, record, field, value, replaces, schema])
  )
}

function toText(bytes: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
}

function toBytes(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text), char => char.charCodeAt(0))
}
