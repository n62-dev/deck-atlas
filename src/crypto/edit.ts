import { phoneId, publicKeysOf, type PhoneKeys, type PublicKeys } from './keys'
import { editId, sign, verify } from './sign'
import { isKnownSuite } from './suite'

/**
 * A signed edit, as in section 3 of docs/members-design.md: one phone changes some fields of one record at one time. The phone signs the
 * body (with the suite and our tag, see `sign`); the id is the hash of the same bytes, so it names the edit and not one signature of it.
 * An edit that the admin vouched for (`kept` in the member list) needs no signature: its id says that it is the same edit.
 */
export interface EditBody {
  group: string
  record: string
  /** The id of the signing phone: a hash of its keys. */
  signer: string
  /** Milliseconds since 1970 on the signing phone's clock. */
  time: number
  /** The first edit of a record: it sets all the fields that have no default. */
  create?: true
  fields: Record<string, unknown>
}

/** What is stored and sent: the body, the suite it was signed with, and the signature. */
export interface StoredEdit extends EditBody {
  suite: number
  signature?: string
}

/** An edit that passed `openEdit`: what the replay in `src/core/replay.ts` takes (it has the same shape under the name `Edit`). */
export interface CheckedEdit extends EditBody {
  id: string
}

/** The parts of the member list that decide whether an edit is believed. */
export interface EditCheck {
  group: string
  lowestSuite: number
  phones: readonly { id: string; keys: PublicKeys }[]
  /** The ids of the edits the admin vouched for. */
  kept: ReadonlySet<string>
}

export async function signEdit(keys: PhoneKeys, body: Omit<EditBody, 'signer'>): Promise<StoredEdit> {
  const signed: EditBody = { ...body, signer: await phoneId(await publicKeysOf(keys)) }
  return { suite: keys.suite, ...signed, signature: await sign(keys, 'edit', signed) }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 100

/** What `checkEdit` found: the edit if it is believed, and whether a listed phone's signature on it was wrong (a sender passing on forgeries). */
export interface Checked {
  edit: CheckedEdit | null
  /** Its signer is on the list, with keys of its suite, and the signature doesn't fit. An unknown signer is not this: our list may be older than the sender's. */
  forged: boolean
}

/**
 * The edit, if it is one this phone believes; null otherwise, and never a throw, whatever a sender made up. The id is worked out first: in
 * `kept` it needs nothing more. Otherwise the signer has to be on the list, with keys of this suite, the suite may not be below the list's
 * lowest, and the signature has to fit the group, the record, the fields and the time. Whether the edit counts is for the replay.
 */
export async function checkEdit(raw: unknown, check: EditCheck): Promise<Checked> {
  const no: Checked = { edit: null, forged: false }
  if (!isObject(raw)) return no
  const { suite, group, record, signer, time, create, fields, signature } = raw
  if (typeof suite !== 'number' || !isKnownSuite(suite) || group !== check.group || !isText(record) || !isText(signer)) return no
  if (!Number.isSafeInteger(time) || (time as number) < 0 || (create !== undefined && create !== true) || !isObject(fields)) return no
  if (signature !== undefined && typeof signature !== 'string') return no

  const body: EditBody = { group, record, signer, time: time as number, ...(create === true && { create }), fields }
  const id = await editId(suite, body)
  if (check.kept.has(id)) return { edit: { id, ...body }, forged: false }
  if (signature === undefined || suite < check.lowestSuite) return no
  const phone = check.phones.find(listed => listed.id === signer)
  if (!phone || phone.keys.suite !== suite) return no
  return await verify(phone.keys, 'edit', body, signature) ? { edit: { id, ...body }, forged: false } : { edit: null, forged: true }
}

export async function openEdit(raw: unknown, check: EditCheck): Promise<CheckedEdit | null> {
  return (await checkEdit(raw, check)).edit
}
