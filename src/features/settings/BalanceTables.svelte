<script lang="ts">
  import { balanceTable, MODES, type GameType } from '../../core/game-types'

  /** The fold under the switch: one table per mode that has turn order balance, built from the list of modes, so it can't go out of date. */
  interface Props {
    types: GameType[]
  }

  const { types }: Props = $props()
</script>

<details class="fold">
  <summary>How turn order balance works</summary>
  <p>
    A house rule for those who play later: on their first turn a scry, which goes when it is done or when that turn ends, or one mana of any
    colour once per game. Both are buttons on the player's tile at the table.
  </p>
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
    {#each notes as note (note)}<p class="note">{note}</p>{/each}
  {/each}
</details>

<style>
  .fold {
    padding: 0.75rem 0;
    border-bottom: 1px solid rgb(255 255 255 / 0.08);
    font-size: 0.875rem;
    color: rgb(255 255 255 / 0.7);
  }

  summary {
    cursor: pointer;
    color: white;
  }

  p {
    margin-top: 0.5rem;
    line-height: 1.5rem;
  }

  table {
    width: 100%;
    margin-top: 0.75rem;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }

  caption {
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

  .note {
    font-size: 0.75rem;
    line-height: 1.25rem;
  }
</style>
