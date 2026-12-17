<script lang="ts">
  import { untrack } from 'svelte'
  import { ChevronLeft } from '@lucide/svelte'
  import type { ArchetypeMix } from '../../core/records'
  import { ARCHETYPES, archetypeName, leftToGive, NO_SHARES, stepShare, styleToSave, type Archetype } from '../../core/styles'
  import Help from '../../ui/Help.svelte'
  import HoldButton from '../../ui/HoldButton.svelte'
  import { PressTracker } from '../../ui/press'
  import StyleMap from './StyleMap.svelte'

  /**
   * Entering a deck's style, an inner screen above its form: 100 points over the four archetypes in steps of 5, and the dot on the
   * small map. See "Entering the style" in docs/atlas-design.md. `onUse` gets the style, or null for none.
   */
  interface Props {
    name: string
    mix: ArchetypeMix | null
    onUse: (mix: ArchetypeMix | null) => void
    onBack: () => void
  }
  const { name, mix, onUse, onBack }: Props = $props()

  let shares = $state.raw(untrack(() => mix) ?? NO_SHARES)
  const left = $derived(leftToGive(shares))
  const saved = $derived(styleToSave(shares))

  // Only one finger counts at a time on the − and + buttons; a count stops where nothing can change any more.
  const presses = new PressTracker()
  function step(archetype: Archetype, direction: 1 | -1) {
    const next = stepShare(shares, archetype, direction)
    if (next === shares) presses.cancelAll()
    shares = next
  }
</script>

<section class="atlas-deck-form deck-style" aria-label="Style">
  <div class="inner">
    <div class="top">
      <button type="button" class="back" onclick={onBack}><ChevronLeft size={22} aria-hidden="true" />Deck</button>
      <h2 class="title">Style of {name}</h2>
      <Help label="About the style">
        <p>Share out 100 points, in steps of 5, by how the deck wins.</p>
        <p>Aggro wins by attacking. Control answers threats and wins late. Combo has cards that win on the spot. Midrange is a bit of everything.</p>
      </Help>
    </div>

    <div class="card">
      <StyleMap mix={shares} hollow={left > 0} />
      <p class="left" class:done={left === 0} aria-live="polite">{left ? `${left} left` : 'All 100 given'}</p>
      {#each ARCHETYPES as archetype (archetype)}
        <div class="share">
          <i style:background="var(--{archetype})"></i>
          <span class="what"><b>{archetypeName(archetype)}</b></span>
          <span class="steps">
            <HoldButton
              class="tap-area step"
              aria-label="Less {archetype}"
              disabled={shares[archetype] === 0}
              oneFinger={presses}
              onPress={() => step(archetype, -1)}>−</HoldButton
            >
            <output aria-label={archetypeName(archetype)}>{shares[archetype]}</output>
            <HoldButton class="tap-area step" aria-label="More {archetype}" disabled={left === 0} oneFinger={presses} onPress={() => step(archetype, 1)}
              >+</HoldButton
            >
          </span>
        </div>
      {/each}
    </div>

    <button type="button" class="btn primary use" disabled={saved === undefined} onclick={() => saved !== undefined && onUse(saved)}>
      {left === 100 ? 'Leave the style empty' : 'Use this style'}
    </button>
    <button type="button" class="btn quiet clear" disabled={left === 100} onclick={() => (shares = NO_SHARES)}>Clear</button>
  </div>
</section>

<style>
  .deck-style {
    z-index: 3;
  }
  /* "?" right after the title, not at the end of the line. */
  .title {
    max-width: max-content;
  }
  .card {
    margin-top: 6px;
    padding: 14px;
    border-radius: 18px;
    background: var(--tile);
  }
  .card :global(.style-map) {
    max-width: 240px;
  }
  .left {
    margin: 4px 0 6px;
    color: #ff7b72;
    font-weight: 700;
    text-align: center;
  }
  .left.done {
    color: #4ade80;
  }
  /* − and + go under the name where both don't fit side by side (Chrome's zoom, et-17). */
  .share {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding: 8px 0;
  }
  .share + .share {
    border-top: 1px solid var(--line);
  }
  .share i {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
  }
  .what {
    flex: 1 0 auto;
  }
  .steps {
    display: grid;
    grid-template-columns: 46px 40px 46px;
    align-items: center;
    gap: 8px;
    margin-left: auto;
  }
  output {
    font-size: 20px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }
  .share :global(.step) {
    width: 46px;
    height: 46px;
    border: 0;
    border-radius: 12px;
    background: var(--raised);
    color: var(--text);
    font-size: 24px;
    font-weight: 600;
    -webkit-touch-callout: none;
  }
  .share :global(.step:active) {
    background: var(--line);
  }
  .share :global(.step:disabled) {
    opacity: 0.3;
  }
  .use {
    width: 100%;
    margin-top: 18px;
  }
  .clear {
    width: 100%;
    margin-top: 6px;
  }
</style>
