<script lang="ts">
  import { onDestroy } from 'svelte'
  import type { CommanderCard, PartnerMode } from '../../core/types'
  import CardSearch from './CardSearch.svelte'
  import PairedPartner from './PairedPartner.svelte'
  import {
    fetchCardByExactName,
    searchCommanders,
    searchSecondaryCommander,
    secondaryKindFor,
    type SecondarySearchKind,
  } from './scryfall'

  interface Props {
    value: CommanderCard[]
    onChange: (cards: CommanderCard[]) => void
  }

  const { value, onChange }: Props = $props()

  const PARTNER_LABELS: Record<Exclude<PartnerMode, null>, string> = {
    partner: 'Partner',
    'partner-with': 'Partner with',
    background: 'Background',
    'friends-forever': 'Friends forever',
    'doctors-companion': "Doctor's companion",
    'time-lord-doctor': 'Time Lord Doctor',
  }

  const SECONDARY_PLACEHOLDERS: Record<SecondarySearchKind, string> = {
    background: 'Search background (optional)…',
    'time-lord-doctor': 'Search Time Lord Doctor (optional)…',
    'doctors-companion': "Search Doctor's companion (optional)…",
    partner: 'Search partner (optional)…',
    'friends-forever': 'Search partner (optional)…',
  }

  const primary = $derived(value[0] ?? null)
  const secondary = $derived(value[1] ?? null)
  const secondaryKind = $derived(secondaryKindFor(primary?.partnerMode ?? null))

  let pairStatus = $state<'idle' | 'loading' | 'empty' | 'error'>('idle')
  let pairLookup: AbortController | null = null

  function stopPairLookup() {
    pairLookup?.abort()
    pairStatus = 'idle'
  }
  onDestroy(() => pairLookup?.abort())

  /** "Partner with" names one exact card, so that one is added without searching. */
  async function addPairedPartner(card: CommanderCard, partnerName: string) {
    const lookup = new AbortController()
    pairLookup = lookup
    pairStatus = 'loading'
    let partner: CommanderCard | null = null
    let failed = false
    try {
      partner = await fetchCardByExactName(partnerName, lookup.signal)
    } catch {
      failed = true
    }
    if (lookup.signal.aborted) return
    pairStatus = failed ? 'error' : partner ? 'idle' : 'empty'
    if (partner) onChange([card, partner])
  }

  function pickPrimary(card: CommanderCard) {
    stopPairLookup()
    onChange([card])
    if (card.partnerMode === 'partner-with' && card.partnerWithName) {
      void addPairedPartner(card, card.partnerWithName)
    }
  }

  function clearPrimary() {
    stopPairLookup()
    onChange([])
  }

  function setSecondary(card: CommanderCard | null) {
    if (primary) onChange(card ? [primary, card] : [primary])
  }
</script>

<div class="flex flex-col gap-2">
  <CardSearch
    selected={primary}
    search={searchCommanders}
    label="Search for a commander"
    placeholder="Search commander…"
    clearLabel="Clear commander"
    emptyText="No valid commanders found"
    badge={card => card.partnerMode && PARTNER_LABELS[card.partnerMode]}
    onPick={pickPrimary}
    onClear={clearPrimary}
  />

  {#if primary?.partnerMode === 'partner-with'}
    <PairedPartner partner={secondary} status={pairStatus} onRemove={() => setSecondary(null)} />
  {:else if primary && secondaryKind}
    {#key primary.name}
      <div class="pl-2">
        <CardSearch
          selected={secondary}
          search={(query, signal) => searchSecondaryCommander(secondaryKind, query, signal)}
          label={SECONDARY_PLACEHOLDERS[secondaryKind]}
          placeholder={SECONDARY_PLACEHOLDERS[secondaryKind]}
          clearLabel="Clear partner"
          emptyText="No compatible commanders found"
          onPick={setSecondary}
          onClear={() => setSecondary(null)}
        />
      </div>
    {/key}
  {/if}
</div>
