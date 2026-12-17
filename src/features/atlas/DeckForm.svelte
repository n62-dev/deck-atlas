<script lang="ts">
  import { sameName } from '../../core/names'
  import { tick, untrack } from 'svelte'
  import { ChevronLeft } from '@lucide/svelte'
  import { deckLink, deckValues, sameDeck } from '../../core/deck-form'
  import { deckName, shortNameOf } from '../../core/deck-names'
  import { ARCHETYPES, styleName } from '../../core/styles'
  import { db } from '../../db/database'
  import { deleteDeck, notSaved, saveDeck, type DeckFormData } from '../../db/deck-form'
  import { addPlayer } from '../../db/seating'
  import CommanderFields from '../../ui/CommanderFields.svelte'
  import { closeOnBack } from '../../ui/close-on-back'
  import { focusFirst, intoView } from '../../ui/focus'
  import './deck-form.css'
  import DeckStyle from './DeckStyle.svelte'

  /**
   * Adding a deck, or changing `data.deck`. Only the commander and the owner are needed; the rest can follow. See "Adding a deck" in
   * docs/atlas-design.md. `onOpen` shows the deck that this one would duplicate. `styling` opens the style above the form. `onMerge` opens
   * the merge with another deck (et-30), beside Delete.
   */
  interface Props {
    data: DeckFormData
    styling?: boolean
    onClose: () => void
    onOpen: (id: string) => void
    onSaved: (message: string, id: string) => void
    onDeleted: () => void
    onMerge: () => void
  }
  let { data, styling = $bindable(false), onClose, onOpen, onSaved, onDeleted, onMerge }: Props = $props()
  // The form is a snapshot of when it opened.
  const { me, players, decks, deck } = untrack(() => data)

  let commander = $state(deck?.commander ?? '')
  let second = $state(deck?.secondCommander ?? '')
  let wantsSecond = $state(!!deck?.secondCommander)
  let owner = $state<string | null>(deck?.player ?? me)
  let pickOwner = $state(false)
  let newPlayer = $state(false)
  let newName = $state('')
  // A new deck's short name follows the commanders until it is typed over.
  let label = $state(deck?.label ?? '')
  let labelTouched = $state(deck !== null)
  let bracket = $state(deck?.bracket ?? null)
  let link = $state(deck?.deckUrl ?? '')
  // Raw: a proxy could not be stored. A new style replaces the whole.
  let mix = $state.raw(deck?.mix ?? null)
  /** The deck that was confirmed to be a different one: "add it anyway". */
  let anyway = $state<string | null>(null)
  let deleting = $state(false)
  // Back closes "Delete this deck?" as Keep it does, and the form stays; with the style open above it, back closes that first.
  $effect(() => (deleting && !styling ? closeOnBack(() => (deleting = false)) : undefined))
  let saving = $state(false)
  /** Why the last save or delete failed. */
  let problem = $state('')
  /** Someone new who was already saved, in case the deck itself failed. */
  let added: string | null = null

  const secondName = $derived(wantsSecond ? second.trim() : '')
  const shownLabel = $derived(labelTouched ? label : shortNameOf(commander.trim(), secondName))
  const asked = $derived(pickOwner || newPlayer || owner === null || owner !== me)
  // The name typed is in the list already: it can be the owner instead (et-30).
  const existing = $derived(players.find(player => sameName(player.name, newName)) ?? null)
  const known = $derived(existing !== null)
  const found = $derived(deck || newPlayer || owner === null ? null : sameDeck(decks, players, owner, commander))
  const duplicate = $derived(found && found.id !== anyway ? found : null)
  const ownerName = $derived(players.find(player => player.id === owner)?.name ?? '')
  const linkOk = $derived(deckLink(link) !== null)
  const noCommander = $derived(commander.trim() === '')
  const noOwner = $derived(!newPlayer && owner === null)
  const noName = $derived(newPlayer && newName.trim() === '')
  const valid = $derived(!noCommander && !noOwner && !noName && !known && linkOk)
  /** Add or Save was tapped with something missing: from then on an empty field that is needed is marked and says so. */
  let tried = $state(false)
  let form: HTMLFormElement

  const focusIfNew = (node: HTMLElement) => {
    if (!deck) focusFirst(node)
  }

  /** Marks what is missing and goes to the first of it: a field gets the keyboard, the owners come into view. */
  async function showMissing() {
    tried = true
    await tick()
    const first = form.querySelector<HTMLElement>('[aria-invalid="true"], .chips.missing')
    if (first instanceof HTMLInputElement) first.focus()
    else if (first) intoView(first)
  }

  async function save() {
    if (duplicate || saving) return
    if (!valid) return showMissing()
    saving = true
    problem = ''
    try {
      const player = newPlayer ? (added ??= await addPlayer(db, newName.trim())) : owner!
      const values = deckValues({ player, commander, secondCommander: secondName, label: shownLabel, bracket, mix, link })
      const id = await saveDeck(db, values, deck)
      onSaved(deck ? 'Saved' : `Added ${deckName(values)}`, id)
    } catch (error) {
      console.error(error)
      problem = notSaved(error)
    } finally {
      saving = false
    }
  }

  async function remove() {
    problem = ''
    try {
      await deleteDeck(db, deck!.id)
      onDeleted()
    } catch (error) {
      console.error(error)
      problem = notSaved(error)
    }
  }
</script>

<section class="atlas-deck-form" aria-label={deck ? 'Change the deck' : 'New deck'} inert={styling}>
  <div class="inner">
    <div class="top">
      <button type="button" class="back" onclick={onClose}><ChevronLeft size={22} aria-hidden="true" />{deck ? 'Deck' : 'Cancel'}</button>
      <h2>{deck ? 'Change the deck' : 'New deck'}</h2>
    </div>

    <!-- novalidate: the browser would refuse a link without https://, which the form adds itself. -->
    <form bind:this={form} novalidate use:focusIfNew onsubmit={event => { event.preventDefault(); void save() }}>
      <CommanderFields bind:commander bind:second bind:wantsSecond missing={tried && noCommander ? 'Name the commander' : ''} />

      {#if asked}
        <span class="label">Whose deck is it?</span>
        <div class="chips" class:missing={tried && noOwner} role="group" aria-label="Whose deck is it?">
          {#each players as player (player.id)}
            <button type="button" class="chip" aria-pressed={!newPlayer && owner === player.id} onclick={() => { newPlayer = false; owner = player.id }}>{player.name}</button>
          {/each}
          <button type="button" class="chip" aria-pressed={newPlayer} onclick={() => (newPlayer = true)}>+ Someone new</button>
        </div>
        {#if tried && noOwner}<p class="problem" role="alert">Pick an owner</p>{/if}
        {#if newPlayer}
          <!-- svelte-ignore a11y_autofocus -->
          <input
            class="field new-name"
            bind:value={newName}
            maxlength="40"
            autocomplete="off"
            placeholder="Their name"
            aria-label="Their name"
            aria-invalid={(tried && noName) || known || undefined}
            autofocus
          />
          {#if existing}
            <p class="problem" role="alert">Already in the list</p>
            <button type="button" class="tap-area link" onclick={() => ((owner = existing.id), (newPlayer = false))}>Pick {existing.name}</button>
          {/if}
          {#if tried && noName}<p class="problem" role="alert">Type their name</p>{/if}
        {/if}
      {:else}
        <button type="button" class="tap-area link" onclick={() => (pickOwner = true)}>Someone else’s?</button>
      {/if}

      {#if duplicate}
        {@const yours = owner === me}
        <div class="dup" role="status">
          <b>{yours ? 'You already have' : `${ownerName} already has`} this deck.</b>
          <button type="button" class="btn primary" onclick={() => onOpen(duplicate.id)}>Open {yours ? 'your' : `${ownerName}’s`} {deckName(duplicate)}</button>
          <button type="button" class="anyway" onclick={() => (anyway = duplicate.id)}>Add anyway</button>
        </div>
      {/if}

      <label class="label" for="deck-label">Short name</label>
      <input
        id="deck-label"
        class="field"
        value={shownLabel}
        oninput={event => { label = event.currentTarget.value; labelTouched = true }}
        maxlength="40"
        autocomplete="off"
      />

      <span class="label">Bracket</span>
      <div class="chips" role="group" aria-label="Bracket">
        {#each [1, 2, 3, 4, 5] as n (n)}
          <button type="button" class="chip" aria-pressed={bracket === n} onclick={() => (bracket = bracket === n ? null : n)}>{n}</button>
        {/each}
      </div>

      <label class="label" for="deck-link">Link to the deck list</label>
      <input
        id="deck-link"
        class="field"
        type="url"
        inputmode="url"
        autocapitalize="off"
        autocomplete="off"
        spellcheck="false"
        placeholder="Moxfield, Archidekt …"
        aria-invalid={!linkOk || undefined}
        bind:value={link}
      />
      {#if !linkOk}<p class="problem" role="alert">Not a web address</p>{/if}

      <span class="label">Style</span>
      <button type="button" class="style-row" aria-label={mix ? `Change the style: ${styleName(mix)}` : 'Add the style'} onclick={() => (styling = true)}>
        {#if mix}
          {@const shares = mix}
          <span class="bar" aria-hidden="true">
            {#each ARCHETYPES.filter(archetype => shares[archetype] > 0) as archetype (archetype)}
              <i style:flex={shares[archetype]} style:background="var(--{archetype})"></i>
            {/each}
          </span>
          <span class="what">
            <b>{styleName(mix)}</b>
            <small>{ARCHETYPES.filter(archetype => shares[archetype] > 0).map(archetype => `${archetype} ${shares[archetype]}`).join(' · ')}</small>
          </span>
          <span class="go">Change ›</span>
        {:else}
          <span class="what"><b>Not set</b></span>
          <span class="go">Add ›</span>
        {/if}
      </button>

      {#if !duplicate}
        <button class="btn primary save" disabled={saving}>{deck ? 'Save' : 'Add the deck'}</button>
      {/if}
      {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
    </form>

    {#if deck}
      {#if deleting}
        <div class="dup" use:intoView>
          <b>Delete this deck?</b>
          <p>Its games still count.</p>
          <button type="button" class="btn danger" onclick={remove}>Delete</button>
          <button type="button" class="btn quiet" onclick={() => (deleting = false)}>Keep it</button>
        </div>
      {:else}
        <button type="button" class="btn merge" onclick={onMerge}>Merge with another deck</button>
        <button type="button" class="btn danger delete" onclick={() => (deleting = true)}>Delete this deck</button>
      {/if}
    {/if}
  </div>
</section>

{#if styling}
  <DeckStyle
    name={shownLabel.trim() || commander.trim() || 'the deck'}
    {mix}
    onBack={() => (styling = false)}
    onUse={chosen => { mix = chosen; styling = false }}
  />
{/if}
