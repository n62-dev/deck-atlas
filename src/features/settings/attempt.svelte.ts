import { DEVICE_STOPPED, LIST_CHANGED, NOT_DELIVERED, REMOVAL_LEFT } from '../../db/admin-lock'

/** Something that can fail, such as saving: the screen says so instead of staying silent. */
export class Attempt {
  failed = $state(false)
  /** The failure was an admin action whose list changed meanwhile (`LIST_CHANGED`): the screen says so. */
  listChanged = $state(false)
  /** The failure is a half-done "Add and remove the old device" (`REMOVAL_LEFT`): its own text. */
  removalLeft = $state(false)
  /** The new device is on the list but did not get the group (`NOT_DELIVERED`): its own text. */
  undelivered = $state(false)
  /** The action is under way. */
  working = $state(false)

  /** Whether it worked. A person who cancels the lock's sheet (a passkey's `NotAllowedError`, or `AbortError`) has done nothing wrong: false, with no failure shown. */
  async run(action: () => Promise<unknown>): Promise<boolean> {
    this.failed = false
    this.listChanged = false
    this.removalLeft = false
    this.undelivered = false
    this.working = true
    try {
      await action()
      return true
    } catch (error) {
      if (error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'AbortError')) return false
      // The screen says that the new device stopped, in its own words.
      if (error instanceof Error && error.message === DEVICE_STOPPED) return false
      console.error(error)
      this.failed = true
      this.listChanged = error instanceof Error && error.message === LIST_CHANGED
      this.removalLeft = error instanceof Error && error.message === REMOVAL_LEFT
      this.undelivered = error instanceof Error && error.message === NOT_DELIVERED
      return false
    } finally {
      this.working = false
    }
  }
}
