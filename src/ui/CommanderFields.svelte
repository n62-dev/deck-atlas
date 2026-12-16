<script lang="ts">
  import type { CommanderCard } from '../core/types'
  import CardSearch from './CardSearch.svelte'
  import { searchCommanders, searchSecondaryCommander, secondaryKindFor } from './scryfall'

  /** The commander and a second one, with Scryfall's suggestions; a typed name works offline. Both forms for a deck use it. */
  let {
    commander = $bindable(''),
    second = $bindable(''),
    wantsSecond = $bindable(false),
  }: { commander?: string; second?: string; wantsSecond?: boolean } = $props()

  // The card picked from Scryfall decides what a second commander can be. Typing over it makes it a plain name.
  let picked = $state.raw<CommanderCard | null>(null)

  const kind = $derived(secondaryKindFor(picked?.partnerMode ?? null))
  const searchSecond = $derived(kind ? (query: string, signal: AbortSignal) => searchSecondaryCommander(kind, query, signal) : searchCommanders)
</script>

<span class="label">Commander</span>
<div class="search">
  <CardSearch
    selected={null}
    text={commander}
    search={searchCommanders}
    label="Commander"
    placeholder="Commander or deck name"
    clearLabel="Clear commander"
    emptyText="No valid commanders found"
    onPick={card => { picked = card; commander = card.name }}
    onClear={() => { picked = null; commander = '' }}
    onText={text => { commander = text; if (picked?.name !== text) picked = null }}
  />
</div>

{#if wantsSecond}
  <span class="label">Second commander</span>
  <div class="search">
    <CardSearch
      selected={null}
      text={second}
      search={searchSecond}
      label="Second commander"
      placeholder="Partner, background …"
      clearLabel="Clear second commander"
      emptyText="No compatible commanders found"
      onPick={card => (second = card.name)}
      onClear={() => (second = '')}
      onText={text => (second = text)}
    />
  </div>
{:else}
  <button type="button" class="link" onclick={() => (wantsSecond = true)}>Has two commanders (partner, background …)</button>
{/if}
