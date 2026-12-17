<script lang="ts">
  import { balanceTable, MODES, type GameType } from '../../core/game-types'

  /**
   * The help panel beside the switch: one table per mode that has turn order balance, built from the list of modes, so it can't go out of
   * date. Where the panel is too narrow for the table (Chrome's zoom, et-17), one line per number of players instead.
   */
  interface Props {
    types: GameType[]
  }

  const { types }: Props = $props()
</script>

<div class="tables">
  <p>House rule: later places get a scry on their first turn, or one mana of any colour once per game, as buttons on their tile.</p>
  {#each types as type (type)}
    {@const { counts, rows, notes } = balanceTable(type)}
    <table>
      <caption>{MODES[type].label}</caption>
      <thead>
        <tr><th scope="col">Turn</th>{#each counts as count (count)}<th scope="col">{count} players</th>{/each}</tr>
      </thead>
      <tbody>
        {#each rows as { place, cells } (place)}
          <tr><th scope="row">{place}</th>{#each cells as cell, i (i)}<td>{cell}</td>{/each}</tr>
        {/each}
      </tbody>
    </table>
    <div class="by-count">
      <p class="caption">{MODES[type].label}</p>
      <dl>
        {#each counts as count, i (count)}
          <dt>{count} players</dt>
          <!-- Places that get nothing ("–") are left out. -->
          <dd>
            {#each rows.filter(row => row.cells[i] && row.cells[i] !== '–') as { place, cells }, k (place)}{#if k}{' · '}{/if}<span>{place} {cells[i]}</span>{/each}
          </dd>
        {/each}
      </dl>
    </div>
    {#each notes as note (note)}<p class="note">{note}</p>{/each}
  {/each}
</div>

<style>
  .tables {
    container-type: inline-size;
    font-size: 0.875rem;
  }

  table {
    width: 100%;
    margin-top: 0.75rem;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }

  caption,
  .caption {
    padding-bottom: 0.25rem;
    text-align: left;
    font-weight: 600;
    color: white;
  }

  th,
  td {
    padding: 0.3rem 0.25rem;
    border-bottom: 1px solid rgb(255 255 255 / 0.06);
    text-align: center;
    font-weight: 400;
  }

  th[scope='row'],
  thead th:first-child {
    text-align: left;
  }

  .by-count {
    display: none;
    margin-top: 0.75rem;
  }

  dl {
    margin: 0;
  }

  dt {
    margin-top: 0.4rem;
    color: var(--soft);
  }

  dd {
    margin: 0;
  }

  dd span {
    white-space: nowrap;
  }

  @container (width < 20em) {
    table {
      display: none;
    }

    .by-count {
      display: block;
    }
  }

  .note {
    font-size: 0.75rem;
    line-height: 1.25rem;
  }
</style>
