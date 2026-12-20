import { loadPhoneKeys, makePhoneKeys, phoneId, publicKeysOf, savePhoneKeys, type PhoneKeys, type PublicKeys } from '../crypto/keys'

/** This phone: its keys (made once, kept in a database of their own, never exportable) and its id on the member lists. */
export interface Phone {
  keys: PhoneKeys
  publicKeys: PublicKeys
  id: string
}

/** The suite a new phone's keys are made in. */
const SUITE = 1

export async function phoneOf(keys: PhoneKeys): Promise<Phone> {
  const publicKeys = await publicKeysOf(keys)
  return { keys, publicKeys, id: await phoneId(publicKeys) }
}

/** The phone's keys, made at the first start. Another window may make them at the same moment; then the first saved ones stay (read back after saving). */
export async function loadOwnPhone(): Promise<Phone> {
  let keys = await loadPhoneKeys(SUITE)
  if (!keys) {
    await savePhoneKeys(await makePhoneKeys(SUITE))
    keys = (await loadPhoneKeys(SUITE))!
  }
  return phoneOf(keys)
}
