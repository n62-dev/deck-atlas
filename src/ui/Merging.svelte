<script lang="ts">
  import { pairKey, toMention, type MergeAccess, type MergeKind, type MergePair } from '../core/merging'
  import type { Preferences } from '../core/preferences'
  import MergeFlow from './MergeFlow.svelte'
  import TwinNotice from './TwinNotice.svelte'

  /**
   * Merging in an area (et-30): Atlas for decks, Chronicle for players. `open` is the id whose page asked for "Merge with another …"; the
   * notice mentions one possible duplicate of `kind` per visit, while `quiet` (the area's first screen shows, nothing over it), if this
   * phone still mentions them and hasn't mentioned that pair before. Its Check opens the two side by side.
   */
  let { kind, access, prefs, onPrefs, quiet, open = $bindable(null), onMerged }: {
    kind: MergeKind
    access: MergeAccess
    prefs: Preferences
    onPrefs: (change: Partial<Preferences>) => void
    quiet: boolean
    open?: string | null
    onMerged?: (stays: string) => void
  } = $props()

  let notice = $state<MergePair | null>(null)
  let checking = $state<[string, string] | null>(null)
  // Once per visit: the area is new each time it opens.
  let looked = false
  $effect(() => {
    if (looked || !quiet || !prefs.mentionDuplicates) return
    looked = true
    void access.twins().then(async pairs => {
      const pair = toMention(pairs, kind, prefs.mentioned)
      if (pair) notice = await access.pair(...pair)
    })
  })

  /** Closed either way, the pair isn't mentioned again on this phone. */
  function done(check: boolean) {
    if (!notice) return
    const [a, b] = notice.sides.map(side => side.id)
    onPrefs({ mentioned: [...prefs.mentioned, pairKey(a, b)] })
    notice = null
    if (check) checking = [a, b]
  }
  function close() {
    open = null
    checking = null
  }
</script>

{#if notice}
  <TwinNotice
    pair={notice}
    mention={prefs.mentionDuplicates}
    onMention={mentionDuplicates => onPrefs({ mentionDuplicates })}
    onCheck={() => done(true)}
    onClose={() => done(false)}
  />
{/if}
{#if open || checking}
  {#key open ?? checking}
    <MergeFlow {access} pick={open} pair={checking} onClose={close} onMerged={stays => (close(), onMerged?.(stays))} />
  {/key}
{/if}
