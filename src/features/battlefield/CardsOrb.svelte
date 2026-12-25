<script lang="ts">
  import type { Preferences } from '../../core/preferences'
  import type { Running } from '../../core/running'
  import Orb from '../../ui/Orb.svelte'
  import { planeCards } from '../../ui/planes.svelte'
  import type { RunningGame } from './running-game.svelte'
  import SchemeFace from './SchemeFace.svelte'
  import TapButton from './TapButton.svelte'

  /**
   * The orb for the cards in the middle: Planechase, set on the start screen for the whole game and dimmed without it; in
   * Archenemy the schemes take its place (Norman, 2026-12-25), dimmed until the archenemy is known.
   */
  const { game, running, prefs, style, anticlockwise, unfolded, say, onOpen }: {
    game: RunningGame
    running: Running
    prefs: Preferences
    style: string
    anticlockwise: boolean
    /** Brings the orbs back in AMOLED mode; false if that was all the tap did. */
    unfolded: () => boolean
    say: (words: string) => void
    /** Opens the window (CardsWindow.svelte), which lies outside the strip and its buttons' look. */
    onOpen: () => void
  } = $props()

  let orb: Orb | undefined = $state()
  const archenemy = $derived(running.table.first)

  function openPlanes() {
    if (!game.planechase) return say('Planechase is off')
    game.openPlanes(planeCards.deck(prefs.planeSets).map(card => card.id))
    onOpen()
  }
  function openSchemes() {
    if (archenemy === null) return
    game.openSchemes()
    onOpen()
  }
</script>

{#if game.schemes}
  {@const ongoing = game.schemes.ongoing.length}
  <TapButton class={['tap-area torb', { later: archenemy === null, lit: game.schemeWaits }]} aria-label={ongoing ? `Schemes, ${ongoing} ongoing` : 'Schemes'} {style} onTap={() => (orb?.spin(), unfolded() && openSchemes())}>
    <Orb ring={88} groove={96} stud={8} {anticlockwise} still bind:this={orb}><SchemeFace /></Orb>
    {#if ongoing}<b class="number">{ongoing}</b>{/if}
  </TapButton>
{:else}
  <TapButton class={['tap-area torb', { later: !game.planechase }]} aria-label="Planechase" {style} onTap={() => (orb?.spin(), unfolded() && openPlanes())}>
    <Orb ring={88} groove={96} stud={8} {anticlockwise} still bind:this={orb}><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" /><path d="M17 9.5c3 .3 4.8 1.2 4.8 2.5 0 2-4.4 3.5-9.8 3.5S2.2 14 2.2 12c0-1.3 1.8-2.2 4.8-2.5" /></svg></Orb>
  </TapButton>
{/if}
