<script lang="ts">
  import { GUIDE, GUIDE_TOPICS, type GuideCase, type GuidePage, type GuideTopic } from './admin-guide'
  import GuideSteps from './GuideSteps.svelte'
  import PageRow from './PageRow.svelte'

  /** "Guide" in the admin panel: the cases, or one of them (`topic`) with its steps and buttons to the panel's pages that do them (`titles`, their names). */
  interface Props {
    topic: GuideTopic | null
    titles: Record<GuidePage, string>
    onOpen: (page: GuideTopic | GuidePage) => void
  }

  const { topic, titles, onOpen }: Props = $props()
  const shown = $derived<GuideCase | null>(topic && GUIDE[topic])
</script>

{#if shown}
  <GuideSteps steps={shown.steps} either={shown.either} />
  <div class="settings-step">
    {#each shown.opens as page, at (page)}
      <!-- Fresh start is never the main button: nobody does one for tidiness. -->
      <button type="button" class="kit-button wide" class:primary={at === 0 && page !== 'fresh'} onclick={() => onOpen(page)}>{titles[page]}</button>
    {/each}
  </div>
{:else}
  <ul class="rows">
    {#each GUIDE_TOPICS as id (id)}<PageRow label={GUIDE[id].title} onOpen={() => onOpen(id)} />{/each}
  </ul>
{/if}

<style>
  .rows {
    margin-top: 0.75rem;
  }
</style>
