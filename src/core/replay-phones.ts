import { replay, type Edit, type ReplayList } from './replay'

/** For tests only: a phone's edits and list, kept the way the plan says (section 3), before the real storage (M4) exists. */

export interface List extends ReplayList {
  version: number
  /** The ids of phones the admin removed: their edits that aren't kept or dropped are held and passed on (waiting, section 4), but count for nothing. */
  removed?: string[]
}

export function edit(id: string, signer: string, time: number, record: string, fields: Edit['fields'], create?: true): Edit {
  return { id, group: 'made-up-group', record, signer, time, fields, ...(create && { create }) }
}

/** The admin's phone is `A` in the tests. */
export const list = (version: number, phones: [id: string, player: string, added: number][], kept: string[] = [], dropped: string[] = []): List =>
  ({ version, admin: 'A', phones: phones.map(([id, player, added]) => ({ id, player, added })), kept, dropped })

export class PhoneStore {
  #edits = new Map<string, Edit>()
  /** `now` is the phones' shared clock in the tests, so that all of them see an edit dated just ahead become valid at the same time. */
  constructor(public list: List, readonly now: () => number) {}

  /** Kept if the list has its id, or its signer is on the list or was removed (waiting) and it isn't dropped; others aren't stored or passed on. */
  #acceptable = (edit: Edit) => this.list.kept.includes(edit.id) || ((this.list.phones.some(phone => phone.id === edit.signer) || (this.list.removed ?? []).includes(edit.signer)) && !this.list.dropped.includes(edit.id))

  /** The edits of removed phones that the list neither keeps nor drops: what the admin's panel shows. */
  waiting() {
    return this.edits().filter(edit => (this.list.removed ?? []).includes(edit.signer) && !this.list.kept.includes(edit.id))
  }

  /** A list ranks higher by its version; a phone that has the newer one first throws away what it no longer keeps. */
  takeList(list: List) {
    if (list.version <= this.list.version) return
    this.list = list
    for (const edit of this.#edits.values()) if (!this.#acceptable(edit)) this.#edits.delete(edit.id)
  }

  take(edit: Edit) {
    if (this.#acceptable(edit)) this.#edits.set(edit.id, edit)
  }

  edits() {
    return [...this.#edits.values()]
  }

  result() {
    return replay(this.#edits.values(), this.list, this.now())
  }
}
