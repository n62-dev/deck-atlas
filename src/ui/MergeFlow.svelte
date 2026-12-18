<script lang="ts">
  import { ChevronLeft, ChevronRight } from '@lucide/svelte'
  import { firstNameOf } from '../core/deck-names'
  import type { Candidate, MergeAccess, MergePair, Side } from '../core/merging'
  import { closeOnBack } from './close-on-back'
  import Confirm from './Confirm.svelte'
  import './merge-flow.css'

  /**
   * Merging a player or deck added twice (et-30), a page over the area: pick the other one (`pick`, the id whose page it was opened on),
   * then the two side by side, which one stays, and "Merge for good". The notice opens it on the two (`pair`). Back goes one step back.
   * See "Merging duplicates" in docs/data-and-sync.md.
   */
  const { access, pick = null, pair: given = null, onClose, onMerged }: {
    access: MergeAccess
    pick?: string | null
    pair?: [string, string] | null
    onClose: () => void
    onMerged: (stays: string) => void
  } = $props()

  let choices = $state<{ self: Side; others: Candidate[] } | null>(null)
  let pair = $state<MergePair | null>(null)
  let stays = $state<string | null>(null)
  let problem = $state('')
  let busy = $state(false)
  /** As long as taps do nothing after a press at the table (WAIT in waiting.svelte.ts). */
  const MERGED_WAIT = 600

  // svelte-ignore state_referenced_locally
  if (pick) void access.candidates(pick).then(read => (choices = read))
  // svelte-ignore state_referenced_locally
  if (given) void compare(...given)

  async function compare(a: string, b: string) {
    problem = ''
    const read = await access.pair(a, b)
    pair = read
    stays = read.stays
  }
  /** Back and Android's back button: from the two to the pick, if it was opened there; otherwise closed. */
  const back = () => (pair && choices ? ((pair = null), (problem = '')) : onClose())
  $effect(() => closeOnBack(back))

  async function merge() {
    if (!pair || !stays || busy) return
    const going = pair.sides.find(side => side.id !== stays)!
    busy = true
    problem = (await access.merge(going.id, stays)) ?? ''
    if (problem) return void (busy = false)
    // Merged: the kept one's page comes 0.6 s later, so that a second tap or a finger that stays does nothing there (E2-1, et-37).
    const kept = stays
    setTimeout(() => onMerged(kept), MERGED_WAIT)
  }

  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  const day = (time: number) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const facts = (side: Side) =>
    side.owner
      ? `${side.owner}’s · ${count(side.games, 'game')}`
      : `${count(side.games, 'game')} · ${count(side.decks, 'deck')}${side.usesApp ? ' · uses the app' : ''}`
  const noun = $derived((pair?.kind ?? (pick?.startsWith('decks/') ? 'decks' : 'players')) === 'decks' ? 'deck' : 'player')

  /** What happens, said before it is done. */
  function outcome(pair: MergePair, stays: string): string {
    const [kept, going] = [pair.sides.find(side => side.id === stays)!, pair.sides.find(side => side.id !== stays)!]
    if (pair.kind === 'players') {
      return `${kept.name} stays. The other’s ${count(going.games, 'game')} and ${count(going.decks, 'deck')} count as ${kept.name}’s from now on, and the other leaves every list.`
    }
    return `${kept.owner}’s ${kept.name} with ${count(kept.games, 'game')} stays as it is. The other’s ${count(going.games, 'game')} ${going.games === 1 ? 'counts' : 'count'} for it from now on, and the other leaves every list.`
  }
</script>

<section class="merge-flow" aria-label={pair ? `Same ${noun}?` : 'Merge'}>
  <div class="inner">
    <div class="top">
      <button type="button" class="back" onclick={back}><ChevronLeft size={22} aria-hidden="true" />Back</button>
      {#if pair}<h2>Same {noun}?</h2>{:else if choices}<h2>Merge {noun === 'deck' ? firstNameOf(choices.self.name) : choices.self.name}</h2>{/if}
    </div>

    {#if pair}
      <div class="two">
        {#each pair.sides as side (side.id)}
          <div class="card side">
            <b>{side.name}</b>
            {#if side.commanders && side.commanders !== side.name}<small>{side.commanders}</small>{/if}
            <small>{facts(side)}</small>
          </div>
        {/each}
      </div>
      {#if pair.together !== null}
        <p class="soft why">They played in the same game on {day(pair.together)}, so they are two {noun}s.</p>
      {:else if stays === null}
        <p class="soft why">
          {pair.only ? `Only ${pair.only} can merge them, on ${pair.only}’s phone.` : 'They can’t be merged on this phone.'}
        </p>
      {:else}
        <h3>Which one stays?</h3>
        <ul class="rows">
          {#each pair.sides as side (side.id)}
            {@const other = pair.sides.find(one => one.id !== side.id)!}
            <li>
              <button type="button" class="choose" aria-pressed={stays === side.id} disabled={!other.mayGo} onclick={() => (stays = side.id)}>
                <span class="dot" aria-hidden="true"></span>
                <span class="who"><b>{side.name}</b><small>{other.mayGo ? facts(side) : `${other.name} can’t be merged away here`}</small></span>
              </button>
            </li>
          {/each}
        </ul>
        <div class="asking">
          <Confirm
            title="Merge these two {noun}s?"
            lines={[outcome(pair, stays), 'This can’t be undone, on any phone.']}
            keep="Keep both"
            act="Merge for good"
            tone="final"
            actDisabled={busy}
            onKeep={onClose}
            onAct={merge}
          />
        </div>
      {/if}
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
    {:else if choices}
      {@const { self, others } = choices}
      <p class="soft">{facts(self)}</p>
      {#if !others.length}
        <p class="soft none">{noun === 'deck' ? 'No other deck has this commander.' : 'There is no other player.'}</p>
      {:else}
        <h3>{noun === 'deck' ? 'Same commander' : 'Same person as'}</h3>
        <ul class="rows">
          {#each others as { side, likely, together, locked, only } (side.id)}
            <li>
              <button type="button" class="pick" class:likely disabled={together !== null || locked} onclick={() => compare(self.id, side.id)}>
                <span class="who">
                  <b>{side.name}</b>
                  <small>{together !== null ? `Played together · ${day(together)}` : locked ? (only ? `Only on ${only}’s phone` : 'Can’t be merged on this phone') : facts(side)}</small>
                </span>
                {#if together === null && !locked}<ChevronRight size={20} aria-hidden="true" />{/if}
              </button>
            </li>
          {/each}
        </ul>
        <p class="soft note">Two who played in the same game are two {noun}s.</p>
      {/if}
    {/if}
  </div>
</section>
