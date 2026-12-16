import { SvelteSet } from 'svelte/reactivity'

/** How long hidden things come back in AMOLED mode, after a touch or a new warning. */
export const LIGHT_FOR = 5000

/** Things that light up for a while in AMOLED mode, each by its own name; lighting one again starts its time anew. */
export class Lights {
  private on = new SvelteSet<string>()
  private timers = new Map<string, ReturnType<typeof setTimeout>>()

  light(name: string): void {
    this.on.add(name)
    clearTimeout(this.timers.get(name))
    this.timers.set(name, setTimeout(() => this.on.delete(name), LIGHT_FOR))
  }

  has(name: string): boolean {
    return this.on.has(name)
  }

  stop(): void {
    for (const timer of this.timers.values()) clearTimeout(timer)
  }
}
