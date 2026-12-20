import { makePhoneKeys, phoneId, publicKeysOf, type PhoneKeys } from './keys'
import { serverPlayer, wireKeys, type AdminPasskey, type ListBody, type ListPhone, type MemberList } from './list'
import { signList } from './list-accept'
import { makeUpPasskey, type MadeUpPasskey } from './made-up-passkey'
import { makeRecoveryKeys, newRecoveryCode, openRecoveryKeys } from './recovery'
import { toBase64Url } from './bytes'

/** For tests only: a made-up group of three phones with two hardware keys, a recovery code, and its first list, signed. Nothing here is anybody's. */
export const GROUP = 'made-up-group'
export const ORIGIN = 'https://atlas.example'
export const RP_ID = 'atlas.example'
export const DAY = 1_800_000_000_000

export interface MadeUpPhone {
  keys: PhoneKeys
  id: string
  /** Its list entry; the player is `players/<id>.1`, which the phone makes itself. */
  entry: ListPhone
}

/** A passkey as the list holds it. */
export const listKey = (passkey: { spki: Uint8Array }, name = 'Passkey on this device'): AdminPasskey => ({ key: toBase64Url(passkey.spki), name })

export async function makeUpPhone(name: string, added: number, suite = 1, extra: Partial<Pick<ListPhone, 'kind' | 'label'>> = {}): Promise<MadeUpPhone> {
  const keys = await makePhoneKeys(suite)
  const publicKeys = await publicKeysOf(keys)
  const id = await phoneId(publicKeys)
  const kind = extra.kind ?? 'device'
  return { keys, id, entry: { id, keys: wireKeys(publicKeys), player: kind === 'server' ? serverPlayer(id) : `players/${id}.1`, name, kind, label: extra.label ?? (kind === 'server' ? 'Pi' : ''), added } }
}

export async function makeUpGroup() {
  const [ada, ben, cleo] = await Promise.all([makeUpPhone('Ada’s phone', DAY), makeUpPhone('Ben’s phone', DAY + 1000), makeUpPhone('Cleo’s phone', DAY + 2000)])
  const [keyA, keyB, stranger] = await Promise.all([1, 2, 3].map(() => makeUpPasskey(ORIGIN, RP_ID)))
  const code = newRecoveryCode()
  const recovery = await makeRecoveryKeys(1, code, GROUP)
  const body: ListBody = {
    suite: 1, group: GROUP, term: 0, version: 1, lowestSuite: 1,
    admin: { phone: ada.id, passkeys: [listKey(keyA, 'YubiKey A'), listKey(keyB, 'YubiKey B')], origin: ORIGIN, rpId: RP_ID },
    recovery: { keys: wireKeys(recovery.keys), box: recovery.box },
    phones: [ada.entry, ben.entry].sort((a, b) => (a.id < b.id ? -1 : 1)),
    removed: [], kept: [], dropped: [],
  }
  return {
    ada, ben, cleo, keyA, keyB, stranger, code, body,
    /** The admin's action: the phone and a hardware key, as in the app. */
    signAsAdmin: (next: ListBody, passkey: MadeUpPasskey = keyA, phone: PhoneKeys = ada.keys): Promise<MemberList> => signList(next, phone, passkey.assert),
    recoveryKeys: () => openRecoveryKeys(code, GROUP, recovery.box),
  }
}

/** The same through JSON, as it arrives from another phone. */
export const sent = (value: unknown): unknown => JSON.parse(JSON.stringify(value))
