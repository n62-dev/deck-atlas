<script lang="ts">
  import { X } from '@lucide/svelte'
  import { untrack } from 'svelte'
  import type { CardArt } from '../../ui/card-art'
  import type { Running } from '../../core/running'
  import { isAsking, limitsReached, sameSide, shownLife, teamOf } from '../../core/table'
  import { enemiesOf } from '../../core/winning'
  import { MARKERS, type Change, type KnockOutHow } from '../../core/timeline'
  import Help from '../../ui/Help.svelte'
  import HoldButton from '../../ui/HoldButton.svelte'
  import Overlay from '../../ui/Overlay.svelte'
  import { HOW } from '../../ui/game-words'
  import { lifeText, reasonOf } from './changes'
  import { ICONS } from './icons'
  import { COUNTER_TARGETS, entryFor, stepOf, valueOf, type Target } from './player-window'
  import './player-window.css'
  import type { RunningGame } from './running-game.svelte'
  import { FACING, miniArea, type Place } from './table-layout'
  import TapButton from './TapButton.svelte'
  import { waitAtFirst } from './waiting.svelte'

  interface Props {
    game: RunningGame
    running: Running
    /** The seat of the player whose window it is. */
    index: number
    /** Opened from the tile's "Can't lose": at the actions, where Done closes the window again. */
    actions: boolean
    places: Place[]
    /** Whether numbers close to knocking someone out are coloured. */
    warn: boolean
    /** The commander art on the tile, whose artist is named here, as Scryfall asks. */
    pictures: CardArt[]
    onClose: () => void
  }

  const { game, running, index, actions, places, warn, pictures, onClose }: Props = $props()

  const table = $derived(running.table)
  const seat = $derived(table.seats[index])
  const name = $derived(game.names[index] ?? `Player ${index + 1}`)
  /** Who goes out together with this player: their team, or just them. In Emperor a team only wins together (`sideName`). */
  const together = $derived(game.teamName(index))
  const team = $derived(teamOf(table, index))
  const teams = $derived(team.length > 1)
  const inWords = $derived(together === 'The team' ? 'the team' : together)
  const side = $derived(places[index].side)
  const partners = $derived(seat.tax.length === 2)
  const asking = $derived(isAsking(seat))
  const wait = waitAtFirst(() => asking)

  /** Showing one number up close, for correcting it, or the actions, or the question how someone is out, or whether they won; otherwise the whole window. */
  let panel = $state<Target | 'actions' | 'out' | 'win' | null>(untrack(() => (actions ? 'actions' : null)))
  const target = $derived(typeof panel === 'string' ? null : panel)
  /** What back does on a page of the window: a step back. On the window itself, at the question about a limit, or on the actions if opened there, it closes. */
  const back = $derived.by(() => {
    if (asking || panel === null || (actions && panel === 'actions')) return undefined
    return () => (panel = panel === 'out' || panel === 'win' ? 'actions' : null)
  })

  const capital = (word: string) => word[0].toUpperCase() + word.slice(1)
  const commanderLabel = (from: number, commander: number) => game.commanderLabel(from, commander)
  function titleOf(what: Target): string {
    // With a team total, what a commander dealt either teammate counts together.
    if (what.kind === 'damage') return `Commander damage from ${commanderLabel(what.from, what.commander)}${teams && table.commanderDamage === 'team' ? ' to the team' : ''}`
    if (what.kind === 'tax') return partners ? `Commander tax for ${commanderLabel(index, what.commander)}` : 'Commander tax'
    return capital(what.kind === 'counter' ? what.counter : what.kind)
  }
  const shortTitleOf = (what: Target) => (what.kind === 'tax' ? (partners ? `Tax ${commanderLabel(index, what.commander)}` : 'Tax') : titleOf(what))
  const add = (what: Target, delta: number) => game.enter(entryFor(what, index, delta))
  /** A tap adds one step, holding opens the correction. */
  const press = (what: Target) => ({ onTap: () => add(what, stepOf(what)), onHold: () => (panel = what) })

  function toggle(marker: (typeof MARKERS)[number]) {
    game.enter({ kind: 'marker', marker, seat: table.markers[marker] === index ? null : index })
  }
  const change = (entry: Change) => game.enter(entry)
  function knockOut(how: KnockOutHow) {
    game.knockOut(index, how)
    onClose()
  }

  /** How someone can be out: a limit they reached, or something they or the table decided. */
  const hows: KnockOutHow[] = $derived([...limitsReached(seat), 'gave-up', 'empty-library', 'card-effect', 'other'])
  /** Poison and tax come after the counters; partners share one cell for their taxes (below). */
  const numbers: Target[] = $derived([...COUNTER_TARGETS, { kind: 'poison' }, ...(partners ? [] : [{ kind: 'tax', commander: 0 } as Target])])
  const iconOf = (what: Target) => ICONS[what.kind === 'counter' ? what.counter : what.kind === 'damage' ? 'out' : what.kind]
  const SkyIcon = $derived(ICONS[table.sky ?? 'day'])
  const artists = $derived([...new Set(pictures.map(picture => picture.artist))].join(' and '))
  const holder = (marker: (typeof MARKERS)[number]) => (table.markers[marker] === null ? null : (game.names[table.markers[marker]!] ?? ''))
</script>

<Overlay {onClose} onBack={back}>
  <div class="pw {side}" style:--turn="{FACING[side]}deg" role="dialog" aria-modal="true" aria-label={name}>
    <div class="head">
      <h2>{name}</h2>
      <p>{#if artists}<small class="artist">Art by {artists}, from Scryfall. ™ & © Wizards of the Coast</small>{/if}</p>
      {#if panel === null && !asking}
        <Help label="How to count">Tap to add. Hold to correct. Commander damage also takes life.</Help>
      {/if}
      <TapButton class="tap-area round" aria-label="Close" onTap={onClose}><X /></TapButton>
    </div>

    <div class="body">
      {#if asking}
        <!-- A limit was reached: asked right here too, not only on the tile underneath. -->
        <div class="panel">
          <h3>{reasonOf(seat)}. Out or still in</h3>
          <div class="row" class:early={wait.early}>
            <TapButton class="pill" onTap={wait.unlessEarly(() => game.stillIn(index))}>Still in</TapButton>
            <TapButton class="pill main" onTap={wait.unlessEarly(() => { game.knockOutAtLimit(index); onClose() })}>Out</TapButton>
          </div>
        </div>
      {:else if panel === 'actions'}
        <div class="panel">
          <h3>Actions</h3>
          <div class="counters">
            <TapButton class={seat.cantLose ? 'on' : ''} aria-pressed={seat.cantLose} onTap={() => game.toggleCantLose(index)}><span class="value"><ICONS.cantLose /></span><small>Can't lose</small></TapButton>
            <TapButton class="ko" onTap={() => (panel = 'out')}><span class="value"><ICONS.out /></span><small>K.O.</small></TapButton>
            <TapButton class="win" onTap={() => (panel = 'win')}><span class="value"><ICONS.win /></span><small>{teams ? 'We win' : 'I win'}</small></TapButton>
          </div>
          <TapButton class="pill main" onTap={() => (actions ? onClose() : (panel = null))}>Done</TapButton>
        </div>
      {:else if panel === 'out'}
        <div class="panel">
          <h3>How {inWords} went out</h3>
          <div class="row outs">
            {#each hows as how (how)}
              <TapButton class="pill" onTap={() => knockOut(how)}>{capital(HOW[how])}</TapButton>
            {/each}
            <TapButton class="pill quiet" onTap={() => (panel = null)}>Still in</TapButton>
          </div>
        </div>
      {:else if panel === 'win'}
        <div class="panel">
          <h3>{game.sideName(index)} {game.winWord(index)} the game?</h3>
          <div class="row">
            <TapButton class="pill" onTap={() => (panel = null)}>Not yet</TapButton>
            <TapButton class="pill main" onTap={() => { game.endGame(team); onClose() }}>{teams ? 'Yes, we won' : 'Yes, I won'}</TapButton>
          </div>
        </div>
      {:else if target}
        <div class="panel">
          <h3>{titleOf(target)}</h3>
          <div class="row">
            <HoldButton class="step" aria-label="Less" onPress={amount => add(target, -amount * stepOf(target))}>−</HoldButton>
            <b data-panel-value>{valueOf(target, seat)}</b>
            <HoldButton class="step" aria-label="More" onPress={amount => add(target, amount * stepOf(target))}>+</HoldButton>
          </div>
          <small>{target.kind === 'damage' ? `${lifeText(shownLife(seat))} life left` : ''}</small>
          <TapButton class="pill main" onTap={() => (panel = null)}>Done</TapButton>
        </div>
      {:else}
        <!-- The table as this player sees it, with "me" in their own place. -->
        <div class="field">
          {#each table.seats as other, j (j)}
            {#if j === index}
              <div class="me" style:grid-area={miniArea(places, index, j)}><b>{lifeText(shownLife(seat))}</b><small>me</small></div>
            {:else if sameSide(table, j, index)}
              <div class="me" style:grid-area={miniArea(places, index, j)}><b>{lifeText(shownLife(other))}</b><small>{game.names[j] ?? `Player ${j + 1}`}, same team</small></div>
            {:else}
              <div class="place" class:enemy={table.win === 'across' && enemiesOf(index, table.seats.length).includes(j)} class:out={other.out !== null} style:grid-area={miniArea(places, index, j)}>
                {#each other.tax as _, commander (commander)}
                  {@const what = { kind: 'damage', from: j, commander } as Target}
                  {@const value = valueOf(what, seat)}
                  <TapButton aria-label="{titleOf(what)}, {value}" {...press(what)}>
                    <b class:zero={value === 0} class:is-yellow={warn && value >= 12}>{value}</b>
                    <small>{commanderLabel(j, commander)}</small>
                  </TapButton>
                {/each}
              </div>
            {/if}
          {/each}
        </div>

        <div class="counters">
          {#each MARKERS as marker (marker)}
            {@const Icon = ICONS[marker]}
            {@const who = holder(marker)}
            <TapButton class={table.markers[marker] === index ? 'on' : ''} aria-pressed={table.markers[marker] === index} onTap={() => toggle(marker)}>
              <span class="value"><Icon /></span><small>{capital(marker)}</small>{#if who && table.markers[marker] !== index}<i>{who}</i>{/if}
            </TapButton>
          {/each}
          <TapButton class={seat.ascend ? 'on' : ''} aria-pressed={seat.ascend} onTap={() => change({ kind: 'ascend', seat: index, on: !seat.ascend })}>
            <span class="value"><ICONS.ascend /></span><small>Ascend</small>
          </TapButton>
          <TapButton
            class={table.sky ? 'on' : ''}
            aria-pressed={table.sky !== null}
            onTap={() => change({ kind: 'day-night', to: table.sky === 'day' ? 'night' : 'day' })}
            onHold={() => change({ kind: 'day-night', to: null })}
          >
            <span class="value"><SkyIcon /></span><small>{table.sky ? capital(table.sky) : 'Day/night'}</small>
          </TapButton>

          {#each numbers as what (JSON.stringify(what))}
            {@const Icon = iconOf(what)}
            {@const value = valueOf(what, seat)}
            <TapButton aria-label="{titleOf(what)}, {value}" {...press(what)}>
              <span class="value"><Icon /><b class:zero={value === 0} class:is-green={warn && what.kind === 'poison' && value > 6}>{value}</b></span>
              <small>{shortTitleOf(what)}</small>
            </TapButton>
          {/each}
          {#if partners}
            <!-- One Tax cell as with one commander (P2, et-36): each half counts one partner's, the first at the start as in the table above;
                 the numbers and the label lie over the two halves as in every cell. -->
            <div class="pair">
              {#each seat.tax as _, commander (commander)}
                {@const what = { kind: 'tax', commander } as Target}
                <TapButton aria-label="{titleOf(what)}, {valueOf(what, seat)}" {...press(what)}></TapButton>
              {/each}
              <span class="shown" aria-hidden="true">
                <span class="value">
                  {#each seat.tax as value, commander (commander)}
                    {#if commander === 1}<ICONS.tax />{/if}<b class:zero={value === 0}>{value}</b>
                  {/each}
                </span>
                <small>Tax</small>
              </span>
            </div>
          {/if}
          <TapButton class="actions" onTap={() => (panel = 'actions')}><span class="value"><ICONS.actions /></span><small>Actions</small></TapButton>
        </div>
      {/if}
    </div>
  </div>
</Overlay>
