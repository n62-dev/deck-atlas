<script lang="ts">
  import { Pencil, Trash2 } from '@lucide/svelte'
  import { MODES } from '../../core/game-types'
  import { ordinal } from '../../core/player-page'
  import { db, live } from '../../db/database'
  import { binGame, isAdmin } from '../../db/game-admin'
  import { readGamePage } from '../../db/standings'
  import ConfirmDialog from '../../ui/ConfirmDialog.svelte'
  import { HOW, listOf } from '../../ui/game-words'
  import GameDecks from './GameDecks.svelte'
  import GameNotes from './GameNotes.svelte'
  import Message from '../../ui/Message.svelte'
  import Page from './Page.svelte'
  import { dayOf, timeOf } from '../../ui/when'

  /**
   * A game's page, over the list of games: who won, the type, players, turns and times, the seats (by place in a live game), then the
   * winning move and the note, which can still change (`GameNotes`). See "A game's page" in docs/chronicle-design.md and
   * mockups/chronicle-pages.js. A player opens their page on top of this one, a deck its page in Atlas.
   */
  const { id, onBack, onDeck, onPlayer }: { id: string; onBack: () => void; onDeck: (id: string) => void; onPlayer: (id: string) => void } =
    $props()

  // undefined until it has been read, null if this phone doesn't have the game.
  const page = live(() => readGamePage(db, id))
  // Only the admin's device may change the decks (`GameDecks`) or put a game in the bin (docs/members-design.md section 1); it comes back, or goes for good, in the admin panel.
  const admin = live(() => isAdmin(db))
  let deleting = $state(false)
  let changing = $state(false)
  let message: Message
  const capital = (words: string) => words[0].toUpperCase() + words.slice(1)
</script>

<Page label="Game" title={$page ? dayOf($page.evening, true) : ''} {onBack}>
  {#snippet icons()}
    {#if $admin && $page}<button type="button" class="kit-icon" aria-label="Change decks" aria-pressed={changing} onclick={() => (changing = !changing)}><Pencil aria-hidden="true" /></button>{/if}
    {#if $admin && $page}<button type="button" class="kit-icon" aria-label="Delete game" onclick={() => (deleting = true)}><Trash2 aria-hidden="true" /></button>{/if}
  {/snippet}
  {#if $page === null}
    <p class="soft">This game isn’t on this phone.</p>
  {:else if $page}
    {@const { game, draw, live: played, seats } = $page}
    {@const winners = seats.filter(seat => seat.won)}
    <div class="card outcome">
      <p class="result">{draw ? 'Draw' : `${listOf(winners.map(seat => seat.name))} won`}</p>
      <p class="soft">{draw ? 'between' : 'with'} {listOf(winners.map(seat => (draw ? seat.name : seat.deckName)))}</p>
      <p class="meta">
        {[
          MODES[game.result.type].label,
          `${seats.length} players`,
          game.turns && `${game.turns} ${game.turns === 1 ? 'turn' : 'turns'}`,
          game.endedAt && `${timeOf(game.playedAt)} to ${timeOf(game.endedAt)}`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </div>

    <h3>{changing ? 'Decks' : played ? 'Places' : 'Players'}</h3>
    {#if changing}<GameDecks {id} onClose={saved => ((changing = false), saved && message.show('Saved'))} />{:else}
    <ol class="seats">
      {#each seats as seat, index (index)}
        <li class="seat" class:winner={seat.won && !draw}>
          <!-- Without places (a game entered afterwards): W or L, as the space is the same. -->
          <i>{seat.won && draw ? '=' : seat.place !== null ? ordinal(seat.place) : seat.won ? 'W' : 'L'}</i>
          <span class="who">
            <button type="button" data-player={seat.player} onclick={() => onPlayer(seat.player)}>{seat.name}</button>
            <button type="button" class="deck" data-deck={seat.deck} onclick={() => onDeck(seat.deck)}>
              {seat.deckName}{#if seat.borrowedFrom}{' '}<small>· {seat.borrowedFrom}’s</small>{/if}
            </button>
          </span>
          <em>
            {#if seat.won}{draw ? 'draw' : 'won'}{:else if seat.out}
              <!-- Turn 0: out before anyone was chosen to go first. -->
              {seat.out.turn ? `out on turn ${seat.out.turn}` : 'out'}<br />{capital(HOW[seat.out.how])}
            {/if}
          </em>
        </li>
      {/each}
    </ol>
    {/if}

    <GameNotes {game} {draw} />

  {/if}
</Page>

<Message fixed bind:this={message} />

{#if deleting}
  <ConfirmDialog
    title="Delete game"
    message="The game leaves the lists and the statistics. You can bring it back in the admin panel."
    confirmLabel="Delete"
    destructive
    onCancel={() => (deleting = false)}
    onConfirm={() => void binGame(db, id).then(onBack)}
  />
{/if}

<style>
  .result {
    font-size: 26px;
    font-weight: 800;
    overflow-wrap: anywhere;
  }
  .outcome .soft {
    margin-top: 2px;
    overflow-wrap: anywhere;
  }
  .meta {
    margin-top: 12px;
    color: var(--soft);
    font-size: 14px;
  }
  .seats {
    display: grid;
    gap: 1px;
    margin: 0;
    padding: 0;
    border-radius: 14px;
    background: var(--line);
    list-style: none;
    overflow: hidden;
  }
  .seat {
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr) auto;
    align-items: center;
    gap: 10px;
    min-height: 60px;
    padding: 0 14px 0 10px;
    background: var(--tile);
  }
  .seat i {
    color: var(--soft);
    font-style: normal;
    font-weight: 700;
    text-align: center;
  }
  .winner i {
    color: var(--strong);
  }
  /* Player and deck are two to a row, so each tap area is half of it (32 px, an exception in e2e/tap-targets.spec.ts): the row's padding is
     theirs, and they reach across. */
  .who {
    display: grid;
    min-width: 0;
  }
  .who button {
    max-width: 100%;
    min-height: 32px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--text);
    font-weight: 600;
    text-align: left;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .who button:first-child {
    padding-top: 6px;
  }
  .who button:last-child {
    padding-bottom: 6px;
  }
  .who .deck {
    color: var(--soft);
    font-size: 14px;
    font-weight: 400;
  }
  em {
    color: var(--soft);
    font-size: 13px;
    font-style: normal;
    text-align: right;
  }
  .winner em {
    color: var(--strong);
    font-size: 15px;
    font-weight: 700;
  }
</style>
