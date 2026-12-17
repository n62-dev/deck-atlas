<script lang="ts">
  import { Check } from '@lucide/svelte'
  import { GAME_TYPES, MODES, type GameType } from '../../core/game-types'

  /** The page under Battlefield's "Type of game ›": every mode that can be played, each with its line; a tap picks it (`onPick`). */
  const { value, onPick }: { value: GameType; onPick: (type: GameType) => void } = $props()
</script>

<ul aria-label="Types of game">
  {#each GAME_TYPES as type (type)}
    <li class="settings-row">
      <button type="button" aria-pressed={type === value} onclick={() => onPick(type)}>
        <span class="label">{MODES[type].label}</span>
        <span class="about">{MODES[type].about}</span>
        {#if type === value}<Check size={20} aria-hidden="true" />{/if}
      </button>
    </li>
  {/each}
</ul>

<style>
  button {
    display: grid;
    width: 100%;
    min-height: inherit;
    grid-template-columns: 1fr auto;
    align-content: center;
    column-gap: 0.5rem;
    padding-block: 0.625rem;
    color: white;
    text-align: left;
  }

  .about {
    grid-column: 1;
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--settings-hint);
  }

  button :global(svg) {
    grid-column: 2;
    grid-row: 1 / 3;
    align-self: center;
    color: var(--color-accent);
  }
</style>
