<script lang="ts">
  import type { PlayerRecord } from '../../core/records'
  import type { CommanderCard } from '../../core/types'
  import CardSearch from './CardSearch.svelte'
  import { focusFirst } from './focus'
  import { searchCommanders, searchSecondaryCommander, secondaryKindFor } from './scryfall'

  interface Props {
    /** Whose deck it is unless someone says otherwise: whoever sits there. */
    owner: string
    players: PlayerRecord[]
    onAdd: (owner: string, commander: string, secondCommander: string) => void
  }

  const { owner: seated, players, onAdd }: Props = $props()

  let commander = $state('')
  let second = $state('')
  // The card picked from Scryfall decides what a second commander can be. Typing over it makes it a plain name.
  let picked = $state.raw<CommanderCard | null>(null)
  let wantsSecond = $state(false)
  let chosen = $state<string | null>(null)
  const owner = $derived(chosen ?? seated)
  let otherOwner = $state(false)

  const kind = $derived(secondaryKindFor(picked?.partnerMode ?? null))
  const searchSecond = $derived(kind ? (query: string, signal: AbortSignal) => searchSecondaryCommander(kind, query, signal) : searchCommanders)
  const seatedName = $derived(players.find(player => player.id === seated)?.name)
</script>

<form class="deck-form" use:focusFirst onsubmit={event => { event.preventDefault(); if (commander.trim()) onAdd(owner, commander.trim(), wantsSecond ? second.trim() : '') }}>
  <span class="label">Commander</span>
  <div class="search">
    <CardSearch
      selected={null}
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

  {#if otherOwner}
    <label class="label" for="deck-owner">Whose deck is it?</label>
    <select id="deck-owner" class="field" value={owner} onchange={event => (chosen = event.currentTarget.value)}>
      {#each players as player (player.id)}
        <option value={player.id}>{player.name}</option>
      {/each}
    </select>
  {:else if seatedName}
    <p class="note">{seatedName}’s deck. <button type="button" class="link" onclick={() => (otherOwner = true)}>Someone else’s?</button></p>
  {/if}

  <button class="go" disabled={!commander.trim()}>Add deck</button>
</form>
