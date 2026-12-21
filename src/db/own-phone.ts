import { addGroupKeys, deleteGroupKeys, loadGroupKeys, makePhoneKeys, phoneId, publicKeysOf, type PhoneKeys, type PublicKeys } from '../crypto/keys'

/**
 * This phone in one group: its keys there (made for that group, kept in a database of their own, never exportable) and its id on that group's member lists. A phone has
 * keys of its own in every group, so that two groups can't tell it is the same phone.
 */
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

/** New keys, in memory only: they belong to no group until `keepGroupPhone` (a start, or a join whose welcome was opened). */
export async function newPhone(): Promise<Phone> {
  return phoneOf(await makePhoneKeys(SUITE))
}

/** This phone's keys in a group; null if it has none there, or no group. Never makes keys, so two windows can't make two sets. */
export async function loadGroupPhone(group: string | null): Promise<Phone | null> {
  const keys = group === null ? undefined : await loadGroupKeys(group, SUITE)
  return keys ? phoneOf(keys) : null
}

/** Keeps this phone's keys for the group; false if it has keys there already (they stay, as the list names them). */
export const keepGroupPhone = (group: string, phone: Phone): Promise<boolean> => addGroupKeys(group, phone.keys)

/** The group is left: its keys go with it. */
export const forgetGroupPhone = deleteGroupKeys
