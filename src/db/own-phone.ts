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

/**
 * New keys for this phone, for a device that was removed and joins again (docs/members-design.md section 8): a removed phone's id can't be listed again. They are the phone's keys
 * for every group on it, so another group the phone is in would have to be joined again; the screen says so. The app starts anew after it.
 */
export async function renewOwnPhone(): Promise<void> {
  await savePhoneKeys(await makePhoneKeys(SUITE))
}
