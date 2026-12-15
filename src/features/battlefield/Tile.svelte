<script lang="ts">
  import { Droplet } from '@lucide/svelte'
  import { isAsking, limitsReached, shownLife, type SeatState } from '../../core/table'
  import { warningsOf } from '../../core/warnings'
  import { HOW } from './changes'
  import HoldButton from './HoldButton.svelte'
  import { miniArea, type Place } from './table-layout'
  import TapButton from './TapButton.svelte'

  interface Props {
    index: number
    places: Place[]
    names: string[]
    seats: SeatState[]
    /** This player's turn. */
    active: boolean
    /** Nobody was chosen yet ("starts"), or the table asks who is second. */
    choice: 'starts' | 'second' | null
    /** The sum of quick taps, while it is shown. */
    quick: number | null
    under: 'top' | 'left' | 'right' | null
    onLife: (delta: number) => void
    onChoose: () => void
    onOut: () => void
    onStillIn: () => void
    onBackIn: () => void
  }

  const { index, places, names, seats, active, choice, quick, under, onLife, onChoose, onOut, onStillIn, onBackIn }: Props = $props()

  const seat = $derived(seats[index])
  const name = $derived(names[index] ?? `Player ${index + 1}`)
  const place = $derived(places[index])
  const warnings = $derived(warningsOf(seat))
  const worst = $derived(warnings[0])
  const asking = $derived(isAsking(seat))
  const why = $derived.by(() => {
    const how = limitsReached(seat)[0]
    return how === 'life' ? `${seat.life} life` : how === 'poison' ? `${seat.poison} poison` : how ? `${Math.max(0, ...seat.damage.flat())} commander damage` : ''
  })
  const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`)

  // "Out?" appears while someone may still be tapping, so its buttons wait a moment.
  let early = $state(false)
  $effect(() => {
    if (!asking) return
    early = true
    const timer = setTimeout(() => (early = false), 600)
    return () => clearTimeout(timer)
  })
  const unlessEarly = (action: () => void) => () => { if (!early) action() }

  const WARN_COLORS = { life: 'var(--red)', poison: 'var(--green)', 'commander-damage': 'var(--yellow)' }
</script>

<section
  class="seat {place.side}"
  class:turn={active}
  class:is-out={seat.out !== null}
  class:strip-top={under === 'top'}
  class:strip-left={under === 'left'}
  class:strip-right={under === 'right'}
  data-player-id={index}
  aria-label={name}
  style:grid-area={place.side === 'bottom' ? `${place.row} / 1 / auto / span 2` : `${place.row} / ${place.side === 'left' ? 1 : 2}`}
>
  <div class="glow" class:on={!seat.out && warnings.length > 0} style:--warn={worst && WARN_COLORS[worst.kind]} style:--danger={worst?.danger ?? 0}></div>
  <div class="face">
    {#if seat.out}
      <div class="gone">
        <p>{name}<br />out in turn {seat.out.turn}, {HOW[seat.out.how]}</p>
        <TapButton onTap={onBackIn}>Back in</TapButton>
      </div>
    {:else if asking}
      <div class="ask" class:early>
        <p>{why}. Out?</p>
        <div>
          <TapButton class="yes" onTap={unlessEarly(onOut)}>Out</TapButton>
          <TapButton onTap={unlessEarly(onStillIn)}>Still in</TapButton>
        </div>
      </div>
    {/if}

    {#if !seat.out && !asking}
      <HoldButton class="half minus" aria-label="Decrease {name}'s life" onPress={amount => onLife(-amount)}>
        <span class:delta={quick !== null && quick < 0}>{quick !== null && quick < 0 ? signed(quick) : '−'}</span>
      </HoldButton>
      <HoldButton class="half plus" aria-label="Increase {name}'s life" onPress={amount => onLife(amount)}>
        <span class:delta={quick !== null && quick > 0}>{quick !== null && quick > 0 ? signed(quick) : '+'}</span>
      </HoldButton>
      <div class="life" class:is-red={warnings.some(w => w.kind === 'life') && worst.kind !== 'life'} data-life-total>{shownLife(seat)}</div>
      {#if choice}
        <TapButton class="name may-start" onTap={onChoose}><b data-player-name>{name}</b><i>{choice}</i></TapButton>
      {:else}
        <div class="name" class:active data-player-name-box><b data-player-name>{name}</b></div>
      {/if}
      <div class="field" aria-label="Commander damage and poison for {name}">
        <span class="mini">
          {#each seats as other, j (j)}
            {#if j === index}
              <span class="cell me" style:grid-area={miniArea(places, index, j)}>me</span>
            {:else}
              <span class="cell" class:two={other.tax.length === 2} class:out={other.out !== null} style:grid-area={miniArea(places, index, j)}>
                {#each seat.damage[j] as hit, c (c)}
                  <u class:is-yellow={hit >= 12} class:zero={hit === 0}>{hit}</u>
                {/each}
              </span>
            {/if}
          {/each}
        </span>
        <span class="poison" class:is-green={seat.poison > 6} class:zero={seat.poison === 0}><Droplet />{seat.poison}</span>
      </div>
    {/if}
  </div>
</section>
