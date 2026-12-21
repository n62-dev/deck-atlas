import { LIST_CHANGED, REMOVAL_LEFT } from '../../db/admin-lock'

/** Something that can fail, such as saving: the screen says so instead of staying silent. */
export class Attempt {
  failed = $state(false)
  /** The failure was an admin action whose list changed meanwhile (`LIST_CHANGED`): the screen says so. */
  listChanged = $state(false)
  /** The failure is a half-done "Add and remove the old device" (`REMOVAL_LEFT`): its own text. */
  removalLeft = $state(false)

  /** Whether it worked. A person who cancels the lock's sheet (a passkey's `NotAllowedError`, or `AbortError`) has done nothing wrong: false, with no failure shown. */
  async run(action: () => Promise<unknown>): Promise<boolean> {
    this.failed = false
    this.listChanged = false
    this.removalLeft = false
    try {
      await action()
      return true
    } catch (error) {
      if (error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'AbortError')) return false
      console.error(error)
      this.failed = true
      this.listChanged = error instanceof Error && error.message === LIST_CHANGED
      this.removalLeft = error instanceof Error && error.message === REMOVAL_LEFT
      return false
    }
  }
}
