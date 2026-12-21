<script lang="ts">
  import { count } from './count'
  import { previewFreshStart, readSnapshots, type FreshPreview } from '../../db/admin-panel'
  import { db, live } from '../../db/database'
  import { startFresh } from '../../members-panel'
  import Fold from '../../ui/Fold.svelte'
  import { dayOf } from '../../ui/when'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'

  /**
   * "Fresh start" in the admin panel (docs/members-design.md section 5): from today's data, or from one of the weekly snapshots. It shows how many games, decks and players would
   * be taken back, with a fold of their names, then asks for the passkey and signs the new starting point. Never unless forced: nobody does one for tidiness.
   */
  const { onDone }: { onDone: (text: string) => void } = $props()

  const snapshots = live(() => readSnapshots(db))
  /** undefined: nothing picked yet; null: today's data; else the snapshot's time. */
  let source = $state<number | null | undefined>(undefined)
  let preview = $state<FreshPreview | null>(null)
  const saving = new Attempt()

  async function pick(next: number | null) {
    source = next
    preview = await previewFreshStart(db, next === null ? {} : { snapshot: next })
  }

  async function start() {
    if (await saving.run(() => startFresh(source ?? undefined))) onDone(source === null ? 'The group starts again from today’s data.' : `The group starts again from ${dayOf(new Date(source!), true)}.`)
  }
</script>

<p>Starts the group again from the data you pick. Old signatures are dropped; what counts stays.</p>
<h2 class="kit-head">Start from</h2>
<ul class="adm-card" aria-label="Start from">
  <li class="adm-row"><button type="button" class="grow pick" aria-pressed={source === null} onclick={() => void pick(null)}><b>Today’s data</b><small>Keeps everything that counts</small></button></li>
  {#each $snapshots ?? [] as at (at)}
    <li class="adm-row"><button type="button" class="grow pick" aria-pressed={source === at} onclick={() => void pick(at)}><b>{dayOf(new Date(at), true)}</b><small>A weekly snapshot</small></button></li>
  {/each}
</ul>

{#if source !== undefined && preview}
  <h2 class="kit-head">{source === null ? 'Today’s data' : `Back to ${dayOf(new Date(source), true)}`}</h2>
  <div class="adm-card">
    <div class="adm-row"><span class="grow">Games taken back</span><span>{preview.games}</span></div>
    <div class="adm-row"><span class="grow">Decks taken back</span><span>{preview.decks}</span></div>
    <div class="adm-row"><span class="grow">Players changed</span><span>{preview.players}</span></div>
  </div>
  {#if preview.names.length > 0}
    <Fold label="Some of the names" count={preview.names.length}>{#each preview.names as name, at (at)}<p>{name}</p>{/each}</Fold>
  {:else}
    <p>Nothing is taken back.</p>
  {/if}
  {#if preview.missing > 0}<p>{count(preview.missing, 'edit')} of that snapshot {preview.missing === 1 ? 'is' : 'are'} no longer on this device and can’t come back.</p>{/if}
  {#if preview.lost > 0}<p role="alert" class="settings-problem">{count(preview.lost, 'device')} on the list {preview.lost === 1 ? 'has' : 'have'} no player in that snapshot. {preview.lost === 1 ? 'It' : 'They'} would have to be added again.</p>{/if}
  <div class="settings-actions"><button type="button" class="kit-button red" onclick={() => void start()}>Fresh start</button></div>
{/if}
<NotSaved {saving} />

<style>
  .pick {
    min-height: 3rem;
    text-align: left;
  }
  .pick[aria-pressed='true'] b {
    color: var(--strong);
  }
  ul {
    padding: 0 14px;
    list-style: none;
  }
</style>
