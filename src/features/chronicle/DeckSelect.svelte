<script lang="ts">
  import type { DeckOwner } from '../../core/game-decks'

  /** A field to pick a deck, by owner: the player's own decks first, then everyone else's. With `empty`, that text while none is picked;
   *  the decks in `taken` are at another seat and can't be picked. */
  let { value = $bindable(), owners, empty, taken = [], ...rest }: {
    value: string; owners: DeckOwner[]; empty?: string; taken?: string[]; id?: string; 'aria-label'?: string; disabled?: boolean
  } = $props()
</script>

<select class="kit-field" bind:value {...rest}>
  {#if empty}<option value="">{empty}</option>{/if}
  {#each owners as owner (owner.id)}
    <optgroup label={owner.name}>
      {#each owner.decks as deck (deck.id)}<option value={deck.id} disabled={taken.includes(deck.id)}>{deck.name}</option>{/each}
    </optgroup>
  {/each}
</select>
