<script module lang="ts">
  /** The commit the app was built from (vite.config.ts), so Norman can tell which version a phone runs. */
  declare const __BUILD__: string
</script>

<script lang="ts">
  import { ChevronRight } from '@lucide/svelte'
  import licence from '../../../LICENSE?raw'
  import { isKept } from '../../db/keep-data'
  import { CREDITS } from '../../ui/credits'
  import PageRow from './PageRow.svelte'

  const { onNews }: { onNews: () => void } = $props()

  /** Storage protection, asked for while joining, opening a file and after a game (build-7); null where the browser can't say. */
  let kept = $state<boolean | null>(null)
  isKept().then(answer => (kept = answer))
</script>

<ul><PageRow label="What’s new" onOpen={onNews} /></ul>

<h2 class="kit-head">Credits</h2>
<ul class="credits">
  {#each CREDITS as { name, by, what, href } (name)}
    <li><a class="tap-area text-accent underline" {href} target="_blank" rel="noreferrer">{name}</a>{by}: {what}</li>
  {/each}
</ul>

<h2 class="kit-head">Notice</h2>
<!-- Wizards' required wording, unchanged (docs/fan-content.md). -->
<p>
  Deck Atlas is unofficial Fan Content permitted under the
  <a class="tap-area text-accent underline" href="https://company.wizards.com/en/legal/fancontentpolicy" target="_blank" rel="noreferrer">Fan Content Policy</a>.
  Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
</p>

<details class="licence">
  <summary class="settings-row">Licence<ChevronRight size={20} aria-hidden="true" /></summary>
  <p>{licence}</p>
</details>

{#if kept !== null}
  <p class="kept">
    {kept ? 'This phone keeps the data.' : 'The browser may delete the data when the phone runs low on space. Install the app to keep it.'}
  </p>
{/if}
<!-- The source on the build's line, so About still fits a phone without scrolling (Norman, 2026-12-19). -->
<div class="build">
  Build <span class="select-text">{__BUILD__}</span> ·
  <a class="tap-area text-accent underline" href="https://github.com/n62-dev/deck-atlas" target="_blank" rel="noreferrer">Source on GitHub</a>
</div>

<style>
  /* Sections a little closer than on the other pages, so that About fits a phone without scrolling, also with the row above them. */
  ul + h2.kit-head {
    margin-top: 1.25rem;
  }

  .credits {
    margin-top: -0.5rem;
    font-size: 0.875rem;
    line-height: 1.5rem;
    color: var(--settings-hint);
  }

  /* A row each, as high as a finger's tap on its link. */
  .credits li {
    padding-block: 0.75rem;
  }

  /* A row like the others, its "›" turned down while it is open. */
  .licence {
    margin-top: 1.25rem;
    border-top: 1px solid var(--settings-line);
  }

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary :global(svg) {
    margin-right: -4px;
    color: var(--settings-hint);
    transition: rotate 0.15s;
  }

  [open] summary :global(svg) {
    rotate: 90deg;
  }

  .licence p {
    padding-block: 0.75rem;
    font-size: 0.75rem;
    line-height: 1.25rem;
    color: var(--settings-hint);
    white-space: pre-line;
  }

  /* Small lines at the end, as a hint. */
  .kept,
  .build {
    margin-top: 1.25rem;
    font-size: 0.875rem;
    color: var(--settings-hint);
    text-align: center;
  }

  .kept + .build {
    margin-top: 0.5rem;
  }
</style>
