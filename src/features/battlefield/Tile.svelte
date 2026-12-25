<script lang="ts">
  import { Droplet } from '@lucide/svelte'
  import type { CardArt } from '../../ui/card-art'
  import { isAsking, isStillIn, shownLife, type Table } from '../../core/table'
  import { BONUSES, type Bonus } from '../../core/turn-order'
  import { warningsOf } from '../../core/warnings'
  import { emperorsOf, enemiesOf } from '../../core/winning'
  import Art, { shownArt } from './Art.svelte'
  import { lifeText, reasonOf } from './changes'
  import EmperorFace from './EmperorFace.svelte'
  import type { Epitaph } from './gravestone'
  import Gravestone from './Gravestone.svelte'
  import { ICONS } from './icons'
  import Marks from './Marks.svelte'
  import SchemeFace from './SchemeFace.svelte'
  import { gridArea, miniArea, type Place } from './table-layout'
  import TapButton from './TapButton.svelte'
  import { waitAtFirst } from './waiting.svelte'
  import './narrow-tile.css'
  import HoldButton from '../../ui/HoldButton.svelte'

  interface Props {
    index: number
    places: Place[]
    names: string[]
    table: Table
    /** This player's turn. */
    active: boolean
    /**
     * The table asks who goes first or second: "offer", this player may be picked, by a tap on their name, drawn big in the middle; "wait",
     * not this one. Life and − / + are hidden meanwhile.
     */
    pick: 'offer' | 'wait' | null
    /** What turn order balance still gives this player: a button in a corner of the tile for each, until it is used. */
    bonuses: Bonus[]
    /** The sum of quick taps, while it is shown. */
    quick: number | null
    under: 'top' | 'left' | 'right' | null
    /** The top corner where the column of the slim device begins or ends. */
    columnEnd: 'left' | 'right' | null
    /** Whether the border and the numbers light up as a player gets close to being out. */
    warn: boolean
    /** AMOLED mode: hidden things are back for a while after a touch on the tile, and its warning lights the border for a while. */
    awake: boolean
    fresh: boolean
    /** The words on this player's gravestone, once they are out. */
    epitaph: Epitaph
    /** The commander art behind the tile, if it has any. */
    pictures: CardArt[]
    onLife: (delta: number) => void
    /** Opens the player window, or its actions at once. */
    onOpen: (actions: boolean) => void
    onBonus: (bonus: Bonus) => void
    onChoose: () => void
    onOut: () => void
    onStillIn: () => void
    onBackIn: () => void
  }

  const { index, places, names, table, active, pick, bonuses, quick, under, columnEnd, warn, awake, fresh, epitaph, pictures, onLife, onOpen, onBonus, onChoose, onOut, onStillIn, onBackIn }: Props = $props()

  /** `sides`: a teammate isn't an opponent. `markers`: who is the monarch and who has the initiative. */
  const { seats, sides, markers } = $derived(table)
  const seat = $derived(seats[index])
  /** Alone against all the others: the archenemy, with the symbol before the name. */
  const alone = $derived(new Set(sides).size === 2 && sides.length > 2 && sides.filter(side => side === sides[index]).length === 1)
  const emperor = $derived(table.win === 'emperor' && emperorsOf(sides).includes(index))
  /** Star: the two to beat, ringed in the small field. */
  const enemies = $derived(table.win === 'across' ? enemiesOf(index, seats.length) : [])
  const name = $derived(names[index] ?? `Player ${index + 1}`)
  const place = $derived(places[index])
  const warnings = $derived(warn ? warningsOf(seat) : [])
  const worst = $derived(warnings[0])
  const stillIn = $derived(isStillIn(seat))
  /** A tap on "Still in" asks again, on this tile only; nothing is stored until it is answered with "Out". */
  let again = $state(false)
  $effect(() => {
    if (!stillIn) again = false
  })
  const asking = $derived(isAsking(seat) || (again && stillIn))
  const total = $derived(lifeText(shownLife(seat)))
  const why = $derived(reasonOf(seat))
  const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`)

  const wait = waitAtFirst(() => asking)

  const WARN_COLORS = { life: 'var(--red)', poison: 'var(--green)', 'commander-damage': 'var(--yellow)' }
  /** In AMOLED mode the border lights up only for a while; then the life total keeps the colour. */
  const GLYPH_COLORS = { life: 'var(--redtext)', poison: 'var(--green)', 'commander-damage': 'var(--yellow)' }
  /** Who painted the pictures shown on the tile, both with partners; Scryfall wants the artist on the same screen as the picture. */
  const artists = $derived([...new Set(pictures.filter(picture => shownArt.has(picture.url)).map(picture => picture.artist))].join(' & '))
  /** The small field shows nothing but zeros: AMOLED mode shows three dots instead. */
  const nothing = $derived(seat.poison === 0 && seat.damage.every(hits => hits.every(hit => hit === 0)))
</script>

<section
  class="seat {place.side}"
  class:turn={active}
  class:is-out={seat.out !== null}
  class:has-bonus={bonuses.length > 0 || seat.cantLose || stillIn}
  class:two-bonuses={bonuses.length > 0 && (seat.cantLose || stillIn)}
  class:strip-top={under === 'top'}
  class:strip-left={under === 'left'}
  class:strip-right={under === 'right'}
  class:column-left={columnEnd === 'left'}
  class:column-right={columnEnd === 'right'}
  class:awake
  class:fresh
  class:has-art={pictures.length > 0}
  data-player-id={index}
  aria-label={name}
  style:grid-area={gridArea(place)}
>
  {#if pictures.length > 0}<Art {pictures} side={place.side} />{/if}
  <div class="glow" class:on={!seat.out && warnings.length > 0} style:--warn={worst && WARN_COLORS[worst.kind]} style:--danger={worst?.danger ?? 0}></div>
  <div class="face">
    {#if seat.out}
      <Gravestone {name} out={seat.out} {epitaph} onBackIn={onBackIn} />
    {:else if asking}
      <div class="ask" class:early={wait.early}>
        <p>{why}. Out or still in</p>
        <div>
          <TapButton class="tap-area yes" onTap={wait.unlessEarly(onOut)}>Out</TapButton>
          <TapButton class="tap-area" onTap={wait.unlessEarly(() => (isAsking(seat) ? onStillIn() : (again = false)))}>Still in</TapButton>
        </div>
      </div>
    {/if}

    {#if !seat.out && !asking}
      {#if pick === 'offer'}
        <TapButton class="pick" onTap={onChoose}><span class="life"><b data-player-name>{name}</b></span></TapButton>
      {:else if pick === 'wait'}
        <div class="name" data-player-name-box><b data-player-name>{name}</b></div>
      {:else}
        <HoldButton class="half minus" aria-label="Decrease {name}'s life" onPress={amount => onLife(-amount)}>
          <span class:delta={quick !== null && quick < 0}>{quick !== null && quick < 0 ? signed(quick) : '−'}</span>
        </HoldButton>
        <HoldButton class="half plus" aria-label="Increase {name}'s life" onPress={amount => onLife(amount)}>
          <span class:delta={quick !== null && quick > 0}>{quick !== null && quick > 0 ? signed(quick) : '+'}</span>
        </HoldButton>
        <div
          class="life"
          class:is-red={warnings.some(w => w.kind === 'life') && worst.kind !== 'life'}
          style:--signs={total.length + (shownLife(seat) < 0 ? 0.2 : 0)}
          style:--glyph={worst && GLYPH_COLORS[worst.kind]}
          data-life-total
        ><span>{total}</span></div>
        {#each bonuses as bonus (bonus)}
          {@const { entry, words } = BONUSES[bonus]}
          {#if entry === 'scry'}
            <TapButton class="tap-area bonus scry {active ? 'now' : ''}" aria-label="{name}: {words}, tap when done" onTap={() => onBonus(bonus)}><ICONS.scry /><span>{words[0].toUpperCase()}{words.slice(1)}</span></TapButton>
          {:else if entry === 'bonus-mana'}
            <TapButton class="tap-area bonus mana" aria-label="{name}: use one mana of any colour" onTap={() => onBonus(bonus)}><ICONS.mana /></TapButton>
          {/if}
        {/each}
        {#if seat.cantLose}
          <TapButton class="tap-area bonus state now" aria-label="Can't lose" onTap={() => onOpen(true)}><ICONS.cantLose /></TapButton>
        {:else if stillIn}
          <TapButton class="tap-area bonus state still" aria-label="Still in" onTap={() => (again = true)}><ICONS.stillIn /><span>Still in</span></TapButton>
        {/if}
        <div class="name" class:active data-player-name-box>
          {#if alone}<SchemeFace />{:else if emperor}<EmperorFace />{/if}<b data-player-name>{name}</b>
          <TapButton class="to-actions" aria-label="Actions for {name}" onTap={() => onOpen(true)} />
        </div>
      {/if}
      <div class="bar">
        <Marks side="have" {markers} {seat} {index} />
        <TapButton class={['field', { nothing }]} aria-label="Commander damage, poison and counters for {name}" onTap={() => onOpen(false)}>
          <span class="mini">
            {#each seats as other, j (j)}
              {#if j === index}
                <span class="cell me" style:grid-area={miniArea(places, index, j)}>me</span>
              {:else if sides[j] === sides[index]}
                <span class="cell me mate" style:grid-area={miniArea(places, index, j)}>team</span>
              {:else}
                <span class="cell" class:enemy={enemies.includes(j)} class:two={other.tax.length === 2} class:out={other.out !== null} style:grid-area={miniArea(places, index, j)}>
                  {#each seat.damage[j] as hit, c (c)}
                    <u class:is-yellow={warn && hit >= 12} class:zero={hit === 0}>{hit}</u>
                  {/each}
                </span>
              {/if}
            {/each}
          </span>
          <span class="poison" class:is-green={warn && seat.poison > 6} class:zero={seat.poison === 0}><Droplet />{seat.poison}</span>
          <!-- Just above the small field, facing the player like the picture; it catches no taps. -->
          {#if artists}<span class="artist" aria-hidden="true">Art by {artists}</span>{/if}
        </TapButton>
        <Marks side="count" {markers} {seat} {index} />
      </div>
    {/if}
  </div>
</section>
