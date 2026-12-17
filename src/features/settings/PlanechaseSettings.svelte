<script lang="ts">
  import { Download, Info, RefreshCw, Trash2 } from '@lucide/svelte'
  import { onMount } from 'svelte'
  import type { Preferences } from '../../core/preferences'
  import { PLANE_SETS, type PlaneSet } from '../../core/planes'
  import { planeCards } from '../../ui/planes.svelte'
  import Switch from './Switch.svelte'

  /**
   * Settings › Battlefield › Planechase (et-29): the sets the deck is made of, and what this phone keeps of the cards (src/ui/planes.svelte.ts):
   * their text, asked for again after a week or with Refresh, and their pictures, kept once seen or all with Download planes.
   */
  interface Props {
    prefs: Preferences
    onChange: (change: Partial<Preferences>) => void
  }

  const { prefs, onChange }: Props = $props()

  onMount(() => {
    void planeCards.refresh()
    void planeCards.countPictures()
  })

  /** Scryfall's normal pictures of planes are about 107 KB each. */
  const PICTURE_KB = 107
  const cards = $derived(planeCards.deck(prefs.planeSets))
  const kept = $derived(planeCards.pictures ? cards.filter(card => planeCards.pictures!.has(card.image)).length : 0)
  const all = $derived(cards.length > 0 && kept === cards.length)
  const megabytes = (count: number) => `${Math.max(1, Math.round((count * PICTURE_KB) / 1000))} MB`
  const days = $derived(planeCards.kept ? Math.floor((Date.now() - planeCards.kept.fetchedAt) / 86_400_000) : 0)

  function setSet(set: PlaneSet, on: boolean) {
    onChange({ planeSets: PLANE_SETS.map(({ set }) => set).filter(other => (other === set ? on : prefs.planeSets.includes(other))) })
  }
</script>

<p>One deck for the table, shuffled at each game’s start.</p>

<h2>Sets</h2>
{#each PLANE_SETS as { set, label, note } (set)}
  <Switch {label} {note} checked={prefs.planeSets.includes(set)} onChange={on => setSet(set, on)} />
{/each}

<h2>On this phone</h2>
<div class="settings-row kept">
  <span class="label">
    Cards
    <small>
      {#if planeCards.download}
        Keeping pictures: {planeCards.download.done} of {planeCards.download.total}
      {:else if !planeCards.kept}
        {planeCards.asking ? 'Asking Scryfall …' : 'Not on this phone yet'}
      {:else}
        {cards.length} cards · {all ? `all pictures kept, ${megabytes(kept)}` : `${kept} picture${kept === 1 ? '' : 's'} kept`}
      {/if}
    </small>
  </span>
  {#if planeCards.download}
    <button type="button" class="tap-area settings-button" onclick={() => planeCards.stop()}>Stop</button>
  {:else if all}
    <button type="button" class="tap-area settings-button" onclick={() => void planeCards.removeAll()}><Trash2 aria-hidden="true" />Remove pictures</button>
  {:else}
    <button type="button" class="tap-area settings-button" disabled={cards.length === 0 && planeCards.kept !== null} onclick={() => void planeCards.downloadAll(prefs.planeSets)}>
      <Download aria-hidden="true" />Download planes
    </button>
  {/if}
</div>
{#if planeCards.download}
  <div class="progress" aria-hidden="true"><i style:width="{planeCards.download.total ? (100 * planeCards.download.done) / planeCards.download.total : 0}%"></i></div>
{:else if planeCards.problem}
  <div role="status" class="settings-result problem">
    <Info aria-hidden="true" />{planeCards.problem === 'offline' ? 'No internet.' : 'Scryfall didn’t answer. Try again later.'}
    {planeCards.kept ? 'The cards’ text is on this phone; the die and the text work without.' : 'The die works without the cards.'}
  </div>
{:else if !planeCards.kept}
  <p>The text of every card and their pictures, about 9 MB. Best on Wi-Fi.</p>
{:else if !all}
  <p>Pictures not kept are fetched when a plane turns up, if the phone is online; without, the window shows the card’s text. All pictures: about {megabytes(cards.length)}.</p>
{/if}
{#if planeCards.kept}
  <div class="settings-row kept">
    <span class="label">Card text<small>Fetched {days === 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}, again after a week</small></span>
    <button type="button" class="tap-area settings-button" disabled={planeCards.asking} onclick={() => void planeCards.refresh(true)}><RefreshCw aria-hidden="true" />Refresh</button>
  </div>
{/if}
<p class="credit">Card text and pictures: Scryfall. ™ &amp; © Wizards of the Coast.</p>

<style>
  .kept {
    display: flex;
    align-items: center;
    gap: 0 0.5rem;
  }

  .label {
    flex: 1;
    padding-block: 0.5rem;
  }

  small {
    display: block;
    font-size: 0.875rem;
    line-height: 1.25rem;
    color: var(--settings-hint);
  }

  .settings-button:disabled {
    opacity: 0.4;
  }

  .progress {
    height: 6px;
    margin-top: 0.5rem;
    border-radius: 99px;
    background: rgb(255 255 255 / 0.1);
    overflow: hidden;
  }

  .progress i {
    display: block;
    height: 100%;
    background: var(--color-accent);
  }

  .credit {
    margin-top: 1.5rem;
  }
</style>
