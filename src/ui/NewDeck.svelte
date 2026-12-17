<script lang="ts">
  import type { PlayerRecord } from '../core/records'
  import CommanderFields from './CommanderFields.svelte'
  import { focusFirst } from './focus'

  interface Props {
    /** Whose deck it is unless someone says otherwise: whoever sits there. */
    owner: string
    players: PlayerRecord[]
    onAdd: (owner: string, commander: string, secondCommander: string) => void
  }

  const { owner: seated, players, onAdd }: Props = $props()

  let commander = $state('')
  let second = $state('')
  let wantsSecond = $state(false)
  let chosen = $state<string | null>(null)
  const owner = $derived(chosen ?? seated)
  let otherOwner = $state(false)

  const seatedName = $derived(players.find(player => player.id === seated)?.name)
</script>

<form class="deck-form" use:focusFirst onsubmit={event => { event.preventDefault(); if (commander.trim()) onAdd(owner, commander.trim(), wantsSecond ? second.trim() : '') }}>
  <CommanderFields bind:commander bind:second bind:wantsSecond />

  {#if otherOwner}
    <label class="label" for="deck-owner">Whose deck is it?</label>
    <select id="deck-owner" class="field" value={owner} onchange={event => (chosen = event.currentTarget.value)}>
      {#each players as player (player.id)}
        <option value={player.id}>{player.name}</option>
      {/each}
    </select>
  {:else if seatedName}
    <p class="note">{seatedName}’s deck. <button type="button" class="tap-area link" onclick={() => (otherOwner = true)}>Someone else’s?</button></p>
  {/if}

  <button class="go" disabled={!commander.trim()}>Add deck</button>
</form>
