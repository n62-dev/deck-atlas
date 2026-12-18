<script lang="ts">
  import type { CommanderCard } from '../core/types'
  import CardSearch from './CardSearch.svelte'
  import { searchCommanders, searchSecondaryCommander, secondaryKindFor } from './scryfall'

  /**
   * The commander and a second one, with Scryfall's suggestions; a typed name works offline. Both forms for a deck use it. `missing` is
   * said under an empty commander that is needed, and marks the field.
   */
  let {
    commander = $bindable(''),
    second = $bindable(''),
    wantsSecond = $bindable(false),
    missing = '',
  }: { commander?: string; second?: string; wantsSecond?: boolean; missing?: string } = $props()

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
    emptyText="None found"
    onPick={card => { picked = card; commander = card.name }}
    onClear={() => { picked = null; commander = '' }}
    onText={text => { commander = text; if (picked?.name !== text) picked = null }}
    invalid={!!missing}
  />
</div>
{#if missing}<p class="problem" role="alert">{missing}</p>{/if}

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
      emptyText="None found"
      onPick={card => (second = card.name)}
      onClear={() => (second = '')}
      onText={text => (second = text)}
    />
  </div>
{:else}
  <button type="button" class="kit-link second" onclick={() => (wantsSecond = true)}>+ Second commander</button>
{/if}
