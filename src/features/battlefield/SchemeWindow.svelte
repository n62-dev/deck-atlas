<script lang="ts">
  import { X } from '@lucide/svelte'
  import type { SchemeDeck } from '../../core/scheme-deck'
  import { isOngoing, schemeCounter, schemeText } from '../../core/schemes'
  import Overlay from '../../ui/Overlay.svelte'
  import { schemeCards } from '../../ui/schemes.svelte'
  import CardCounter from './CardCounter.svelte'
  import './planechase.css'
  import PlaneText from './PlaneText.svelte'
  import { QuietWindow } from './quiet-window.svelte'
  import type { RunningGame } from './running-game.svelte'
  import SchemeFace from './SchemeFace.svelte'
  import './schemes.css'
  import { FACING, type Side } from './table-layout'
  import TapButton from './TapButton.svelte'

  /**
   * Archenemy's schemes (Norman, 2026-12-25; mockups/archenemy.html), in the look of the Planechase window: the scheme's text, the ongoing
   * ones to read again or abandon, and the button that sets the next one in motion, blue while one waits. It faces the archenemy.
   */
  const { game, deck, name, side, amoled, onClose }: {
    game: RunningGame
    deck: SchemeDeck
    /** The archenemy. */
    name: string
    side: Side
    amoled: boolean
    onClose: () => void
  } = $props()

  const cards = $derived(schemeCards.byId)
  /** An ongoing scheme tapped in the list, until the next one is set in motion; otherwise the latest. */
  let chosen = $state<string | null>(null)
  const id = $derived(chosen ?? deck.latest)
  const card = $derived(id === null ? null : (cards[id] ?? null))
  const faceUp = $derived(deck.ongoing.find(scheme => scheme.id === id))
  const counter = $derived(card && faceUp ? schemeCounter(card) : null)
  const empty = $derived(deck.order.length === 0 && deck.ongoing.length === 0)
  const waits = $derived(game.schemeWaits)
  const quiet = new QuietWindow(() => amoled, () => onClose())

  function next() {
    chosen = null
    game.nextScheme()
  }
</script>

<Overlay {onClose}>
  <div
    class="pc"
    class:side={side === 'left' || side === 'right'}
    class:amoled
    style:--turn="{FACING[side]}deg"
    style:--shift-x="{quiet.shift[0]}px"
    style:--shift-y="{quiet.shift[1]}px"
    role="dialog"
    tabindex="-1"
    aria-modal="true"
    aria-label="Schemes"
    onpointerdown={quiet.touched}
    onpointerup={quiet.lifted}
    onpointercancel={quiet.lifted}
  >
    <div class="head">
      <div class="title">
        <h2>{card?.name ?? 'Schemes'}</h2>
        <p>{empty ? 'No scheme cards on this phone' : card ? (isOngoing(card) ? (faceUp ? 'Ongoing scheme' : 'Ongoing scheme, abandoned') : 'Scheme') : name}</p>
      </div>
      <TapButton class="tap-area round" aria-label="Close" onTap={onClose}><X size={20} /></TapButton>
    </div>

    <div class="body">
      <div class="reading schemes">
        <div class="text">
          {#if card}
            <PlaneText card={{ name: card.name, text: schemeText(card) }} />
          {:else}
            <p class="note">{empty ? 'Play with paper schemes, or start the next game online.' : 'No scheme yet'}</p>
          {/if}
          {#if counter && faceUp}
            {#key id}<CardCounter name={counter} count={faceUp.counters} onSet={count => game.setSchemeCounters(faceUp.id, count)} />{/key}
          {/if}
        </div>
        {#if deck.ongoing.length}
          <h3>Ongoing</h3>
          <ul class="ongoing">
            {#each deck.ongoing as scheme (scheme.id)}
              {@const label = cards[scheme.id]?.name ?? 'Scheme'}
              <li class:on={scheme.id === id}>
                <TapButton onTap={() => (chosen = scheme.id)}>{label}</TapButton>
                <TapButton class="abandon" aria-label="Abandon {label}" onTap={() => game.abandonScheme(scheme.id)}>Abandon</TapButton>
              </li>
            {/each}
          </ul>
        {/if}
        {#if deck.before}<TapButton class="tap-area sublink show" onTap={() => ((chosen = null), game.backScheme())}>Take back</TapButton>{/if}
      </div>
      {#if !empty}
        <div class="actions">
          <TapButton once class={['tile', { main: waits }]} onTap={next}><SchemeFace /><small>{waits || !deck.latest ? 'Next scheme' : 'One more scheme'}</small></TapButton>
        </div>
      {/if}
    </div>
    {#if card}<p class="credit">From Scryfall. ™ &amp; © Wizards of the Coast</p>{/if}
  </div>
</Overlay>
