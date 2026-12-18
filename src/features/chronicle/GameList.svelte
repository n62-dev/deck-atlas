<script lang="ts">
  import type { Night } from '../../core/nights'
  import ArtCredit from '../../ui/ArtCredit.svelte'
  import EveningGames from './EveningGames.svelte'
  import EveningHead from './EveningHead.svelte'

  /**
   * Games in Chronicle's switch: a tile per night (`EveningHead`), a tap opens its games inside it, one night at a time (`EveningGames`);
   * a tap on a game opens its page. See "List of games" in docs/chronicle-design.md and mockups/games-tab.js (Games A). `open` is the
   * evening of the open night, kept by Chronicle while the app runs. `nights` are those with a game that matches the filters (fb-9).
   */
  let { nights, open = $bindable(null), onGame }: { nights: Night[]; open?: number | null; onGame: (id: string) => void } = $props()

  const years = $derived(new Set(nights.map(night => night.evening.getFullYear())).size > 1)
</script>

<div class="nights">
  {#each nights as night, index (night.evening.getTime())}
    {@const key = night.evening.getTime()}
    {@const year = night.evening.getFullYear()}
    {#if years && (index === 0 || nights[index - 1].evening.getFullYear() !== year)}<h3>{year}</h3>{/if}
    <div class="night" class:open={open === key}>
      <EveningHead {night} open={open === key} onclick={() => (open = open === key ? null : key)} />
      {#if open === key}<EveningGames {night} {onGame} />{/if}
    </div>
  {/each}
</div>
{#if nights.length}<ArtCredit />{/if}

<style>
  .nights {
    display: grid;
    gap: 8px;
  }
  h3 {
    margin: 14px 2px 2px;
    color: var(--soft);
    font-size: 14px;
    font-weight: 600;
  }
  .night {
    overflow: hidden;
    border-radius: 14px;
    background: var(--tile);
  }
</style>
