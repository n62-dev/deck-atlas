<script lang="ts">
  import { ArrowLeftRight } from '@lucide/svelte'
  import type { PlayerRecord } from '../../core/records'
  import { closeOnBack } from '../../ui/close-on-back'

  /**
   * Whose deck it is, right of the form's title (et-40): the owner's name and a square switch button that opens a small list below it, the
   * group's players and "+ Someone new". Picking one closes the list. `name` is what stands beside the title; `missing` rings the button
   * after Add with no owner. Back, Escape or a tap beside the list closes it: the tap lands on a clear layer under the list, not on what
   * lies beside it.
   */
  let {
    players,
    owner = $bindable(),
    newPlayer = $bindable(),
    open = $bindable(false),
    name,
    missing,
  }: { players: PlayerRecord[]; owner: string | null; newPlayer: boolean; open?: boolean; name: string; missing: boolean } = $props()

  $effect(() => (open ? closeOnBack(() => (open = false)) : undefined))

  function pick(id: string | null) {
    newPlayer = id === null
    if (id !== null) owner = id
    open = false
  }
</script>

<svelte:window onkeydown={event => open && event.key === 'Escape' && (open = false)} />

<div class="whose">
  <span class="name" class:none={!name}>{name || 'Whose?'}</span>
  <button
    type="button"
    class="switch"
    aria-label="Whose deck is it?"
    aria-expanded={open}
    class:missing
    onclick={() => (open = !open)}
  >
    <ArrowLeftRight size={20} aria-hidden="true" />
  </button>
  {#if open}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions: Escape and Back close it as well. -->
    <div class="beside" onclick={() => (open = false)}></div>
    <div class="owners" role="group" aria-label="Owners">
      {#each players as player (player.id)}
        <button type="button" aria-pressed={!newPlayer && owner === player.id} onclick={() => pick(player.id)}>{player.name}</button>
      {/each}
      <button type="button" aria-pressed={newPlayer} onclick={() => pick(null)}>+ Someone new</button>
    </div>
  {/if}
</div>

<style>
  /* At the end of the title's line; under it where both don't fit (Chrome's zoom). A long name breaks rather than being cut. */
  .whose {
    position: relative;
    display: flex;
    flex: 0 1 auto;
    align-items: center;
    gap: 6px;
    min-width: 0;
    max-width: 100%;
    margin-left: auto;
  }
  .name {
    min-width: 0;
    font-weight: 600;
    overflow-wrap: anywhere;
    text-align: right;
  }
  .name.none {
    color: var(--soft);
    font-weight: 500;
  }
  /* Above the clear layer, so that it closes the list as it opened it. */
  .switch {
    position: relative;
    z-index: 4;
    display: grid;
    flex: none;
    place-items: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border: 0;
    border-radius: 12px;
    background: var(--raised);
    color: var(--text);
  }
  .switch[aria-expanded='true'] {
    background: var(--strong);
    color: var(--on-strong);
  }
  .switch.missing {
    box-shadow: inset 0 0 0 2px #ff7b72;
  }
  .beside {
    position: fixed;
    inset: 0;
    z-index: 3;
  }
  /* Below the button, from its right edge; a long list scrolls in itself. */
  .owners {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    z-index: 4;
    display: grid;
    width: max-content;
    min-width: min(180px, calc(100vw - 36px));
    max-width: min(300px, calc(100vw - 36px));
    max-height: min(55dvh, 360px);
    padding: 6px;
    overflow-y: auto;
    overscroll-behavior: contain;
    border: 1px solid var(--line);
    border-radius: 16px;
    background: var(--tile);
    box-shadow: 0 10px 28px #000a;
  }
  .owners button {
    min-height: 48px;
    padding: 8px 12px;
    border: 0;
    border-radius: 10px;
    background: none;
    color: var(--text);
    font-size: 15px;
    font-weight: 600;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .owners button[aria-pressed='true'] {
    background: var(--strong);
    color: var(--on-strong);
  }
</style>
