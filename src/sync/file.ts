import { isFields, type Fields } from '../core/values'
import { fromBase64, gunzip, gzip, toBase64 } from './bytes'
import { encryptionKey, groupId } from './group-key'

/** The file that carries a group's data through a messenger, and is the backup. See "By file" in docs/data-and-sync.md. */

/** Raise it only when an older app would misunderstand the data. New fields alone don't need it. */
export const FORMAT = 1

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

export async function unpack(text: string, key: string): Promise<unknown[]> {
  const file = readFile(text)
  if (file.group !== (await groupId(key))) throw new OtherGroup(file.group)
  if (typeof file.format !== 'number' || file.format > FORMAT) {
    throw new FileProblem('This file is from a newer version. Update the app first, then open it again.')
  }
  try {
    const [iv, data] = [fromBase64(file.iv as string), fromBase64(file.data as string)]
    const records: unknown = JSON.parse(await gunzip(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await encryptionKey(key), data)))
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
