/** Something that can fail, such as saving: the screen says so instead of staying silent. */
export class Attempt {
  failed = $state(false)

  /** Whether it worked. */
  async run(action: () => Promise<unknown>): Promise<boolean> {
    this.failed = false
    try {
      await action()
      return true
    } catch (error) {
      console.error(error)
      this.failed = true
      return false
    }
  }
}
