<script lang="ts">
  import type { Night } from '../../core/nights'
  import { deckArt } from '../../ui/deck-art.svelte'
  import GameRow from './GameRow.svelte'

  /** An open night's games, in the order they were played, inside the night's tile with a line between them; one look-up of their art. */
  let { night, onGame }: { night: Night; onGame: (id: string) => void } = $props()

  const artOf = deckArt(() => night.games.flatMap(line => line.table.flatMap(seat => (seat.deck ? [seat.deck] : []))))
</script>

<div class="night-games">
  {#each night.games as line, index (line.id)}
    <GameRow {line} number={index + 1} {artOf} onclick={() => onGame(line.id)} />
  {/each}
</div>

<style>
  .night-games {
    display: grid;
    gap: 1px;
    border-top: 1px solid var(--line);
    background: var(--line);
    --kit-fill: var(--raised);
  }
</style>
