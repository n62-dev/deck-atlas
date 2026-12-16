<script lang="ts">
  import type { SeatState } from '../../core/table'
  import { COUNTERS, MARKERS, type Marker } from '../../core/timeline'
  import { ICONS } from './icons'

  interface Props {
    /** `have` stands left of the small field, `count` right of it. */
    side: 'have' | 'count'
    markers: Record<Marker, number | null>
    seat: SeatState
    index: number
  }

  const { side, markers, seat, index }: Props = $props()

  /** What others must be able to see stays on the tile, but only once it is used. */
  const shown = $derived(
    side === 'have'
      ? [
          ...MARKERS.filter(marker => markers[marker] === index).map(marker => ({ icon: marker, text: '' })),
          ...(seat.ascend ? [{ icon: 'ascend' as const, text: '' }] : []),
          ...(seat.tax.some(Boolean) ? [{ icon: 'tax' as const, text: seat.tax.join('|') }] : []),
        ]
      : COUNTERS.filter(counter => seat.counters[counter] > 0).map(counter => ({ icon: counter, text: String(seat.counters[counter]) }))
  )
</script>

<div class="marks {side}" aria-hidden="true">
  {#each shown as { icon, text } (icon)}
    {@const Icon = ICONS[icon]}
    <span><Icon />{text}</span>
  {/each}
</div>
