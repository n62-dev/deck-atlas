<script lang="ts">
  import { X } from '@lucide/svelte'
  import type { Snippet } from 'svelte'
  import Overlay from '../../ui/Overlay.svelte'
  import { gridArea, placesFor, rowsFor } from './table-layout'

  interface Props {
    title: string
    /** The seat it is about: shown in small, and the sheet faces whoever sits there. */
    seat?: number
    count: number
    /** Lists face the player; typing stays upright, because the phone's keyboard can't turn. */
    upright?: boolean
    onClose: () => void
    children: Snippet
  }

  const { title, seat, count, upright = false, onClose, children }: Props = $props()

  const places = $derived(placesFor(count))
  const side = $derived(seat === undefined || upright ? '' : places[seat].side === 'bottom' ? '' : places[seat].side)
</script>

<Overlay {onClose}>
  <div class="sheet {side}" role="dialog" aria-modal="true" aria-label={title}>
    <div class="head">
      {#if seat !== undefined}
        <span class="mini" style:grid-template-rows={rowsFor(count)} aria-hidden="true">
          {#each places as place, i (i)}
            <i class:here={i === seat} style:grid-area={gridArea(place)}></i>
          {/each}
        </span>
      {/if}
      <h2>{title}</h2>
      <button type="button" class="tap-area close" aria-label="Close" onclick={onClose}><X /></button>
    </div>
    {@render children()}
  </div>
</Overlay>
