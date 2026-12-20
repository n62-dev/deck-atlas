import { isFields, type Fields } from '../../src/core/values'
import { fromBase64, gunzip, gzip, toBase64 } from '../../src/sync/bytes'
import { encryptionKey, groupId } from './old-key'

/** The file that carries a group's data through a messenger, and is the backup. See "By file" in docs/data-and-sync.md. */

/** Raise it only when an older app would misunderstand the data. New fields alone don't need it. */
export const FORMAT = 1

/**
 * The most a phone takes in, as it arrives (`packed`) and unpacked, so that someone with the key can't fill its memory. Far above what a
 * group makes: see "Size limits" in docs/data-and-sync.md, also for the limits of a message over Wi-Fi.
 */
export interface Limit {
  packed: number
  unpacked: number
}
export const MiB = 2 ** 20
/** Packed, 14 times a file of 50 years of games at 150 a year; unpacked, 240 years. */
export const FILE: Limit = { packed: 128 * MiB, unpacked: 256 * MiB }

/** Why a file can't be opened, in words for whoever opens it. */
export class FileProblem extends Error {}

/** A file of another group than the one it was opened with; `group` is that group's id, so the phone can tell whether it has it (et-28). */
export class OtherGroup extends FileProblem {
  constructor(readonly group: unknown) {
    super('This file is from another group.')
  }
}

export async function pack(records: unknown[], key: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await encryptionKey(key), await gzip(JSON.stringify(records)))
  return JSON.stringify({
    app: 'deck-atlas', format: FORMAT, group: await groupId(key), iv: toBase64(iv), data: toBase64(new Uint8Array(data)),
  })
}

export async function unpack(text: string, key: string, limit = FILE): Promise<unknown[]> {
  if (text.length > limit.packed) throw new FileProblem('This file is too large to be a Deck Atlas file.')
  const file = readFile(text)
  if (file.group !== (await groupId(key))) throw new OtherGroup(file.group)
  if (typeof file.format !== 'number' || file.format > FORMAT) {
    throw new FileProblem('This file is from a newer version. Update the app first, then open it again.')
  }
  try {
    const [iv, data] = [fromBase64(file.iv as string), fromBase64(file.data as string)]
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await encryptionKey(key), data)
    const records: unknown = JSON.parse(await gunzip(decrypted, limit.unpacked))
    if (Array.isArray(records)) return records
  } catch {
    // Told below: whatever went wrong, the file can't be used.
  }
  throw new FileProblem('This file is damaged or incomplete. Ask for it again.')
}

function readFile(text: string): Fields {
  try {
    const file: unknown = JSON.parse(text)
    if (isFields(file) && file.app === 'deck-atlas') return file
  } catch {
    // A damaged file that clearly was one of ours.
    if (text.startsWith('{"app":"deck-atlas"')) throw new FileProblem('This file is damaged or incomplete. Ask for it again.')
  }
  throw new FileProblem('This isn’t a Deck Atlas file.')
}
