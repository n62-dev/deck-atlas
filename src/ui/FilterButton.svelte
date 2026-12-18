<script lang="ts">
  import { ListFilter, Undo2, X } from '@lucide/svelte'
  import { chosenOf, clearAll, isOn, showLabel, toggle, type FilterKind } from './filters'
  import Overlay from './Overlay.svelte'

  /**
   * The filter button (et-45, design A of mockups/filters.html): a filled square beside Atlas's search and Chronicle's switch. It opens a
   * window from the bottom with every kind's chips; a choice applies at once, and the main button says what it finds ("Show 3 decks") and
   * closes it. Clear is the undo arrow at its top. Back, Escape and a tap beside it close it too. The same for 4 or 40 players and 2 or 6
   * kinds: the window grows and scrolls. `unit` names what is counted, singular and plural. A sort (fb-9) is a kind like the others, its
   * default order chosen while no other is.
   */
  const { kinds, shown, unit }: { kinds: FilterKind[]; shown: number; unit: [string, string] } = $props()

  let open = $state(false)
  const close = () => (open = false)
  const anyChosen = $derived(chosenOf(kinds).length > 0)
</script>

<button type="button" class="kit-square" aria-label="Filter" aria-haspopup="dialog" aria-expanded={open} onclick={() => (open = true)}>
  <ListFilter aria-hidden="true" />
</button>

{#if open}
  <Overlay onClose={close}>
    <div class="window" role="dialog" aria-modal="true" aria-label="Filter">
      <div class="top">
        <h2>Filter</h2>
        {#if anyChosen}
          <button type="button" class="kit-icon" aria-label="Clear" onclick={() => clearAll(kinds)}><Undo2 aria-hidden="true" /></button>
        {/if}
        <button type="button" class="kit-icon close" aria-label="Close" onclick={close}><X aria-hidden="true" /></button>
      </div>
      <div class="kinds">
        {#each kinds as kind (kind.label)}
          <h3 class="kit-head">{kind.label}</h3>
          <div class="chips" class:circles={kind.circle} role="group" aria-label={kind.label}>
            {#each kind.values as value (value.key)}
              <button
                type="button"
                class="kit-chip"
                class:circle={kind.circle}
                aria-label={value.chip}
                aria-pressed={isOn(kind, value.key)}
                onclick={() => toggle(kind, value.key)}>{value.name}</button
              >
            {/each}
          </div>
        {/each}
      </div>
      <button type="button" class="kit-button primary show" disabled={shown === 0} onclick={close}>{showLabel(shown, unit)}</button>
    </div>
  </Overlay>
{/if}

<style>
  /* A window from the bottom, as the start screen's sheets, above the way back (--way-room): the heading and the main button stay, the
     kinds scroll between them. */
  .window {
    --kit-fill: var(--raised);
    display: flex;
    flex-direction: column;
    align-self: flex-end;
    width: 100%;
    max-width: 520px;
    max-height: calc(100dvh - 24px - var(--way-room));
    margin-bottom: max(var(--way-room), env(safe-area-inset-bottom));
    border-radius: 18px;
    background: var(--tile);
    color: var(--text);
  }
  .top {
    display: flex;
    align-items: center;
    padding: 6px 6px 0 18px;
  }
  h2 {
    flex: 1;
    margin: 0;
    font-size: 20px;
    font-weight: 700;
  }
  .kinds {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 0 16px 8px;
  }
  .kinds .kit-head:first-child {
    margin-top: 4px;
  }
  /* The chips wrap, 8 px apart where their tap areas meet. Circles have their tap area on every side, so the row keeps 4 px for it. */
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 6px;
    padding-block: 4px;
  }
  .chips.circles {
    gap: 8px 10px;
    padding-inline: 4px;
  }
  .show {
    flex: none;
    margin: 8px 16px 16px;
  }
</style>
