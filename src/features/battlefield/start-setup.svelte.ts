import type { Setup } from './start'

/**
 * The table on the start screen, shared with the window for a new game, which opens on top of the atlas. Start.svelte fills it in while
 * it is there; otherwise it is null, and Battlefield opens without the window.
 */
export class StartSetup {
  current = $state.raw<Setup | null>(null)
}
