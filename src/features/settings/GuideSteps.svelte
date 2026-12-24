<script lang="ts">
  import type { GuideStep } from './admin-guide'
  import './members.css'

  /** The steps of a case of the admin's guide (`admin-guide.ts`): the card with rows, each with its number in blue, or without where it is one or the other (`either`). */
  const { steps, either = false }: { steps: GuideStep[]; either?: boolean } = $props()
</script>

<ol class="adm-card">
  {#each steps as step, at (step.text)}
    <li class="adm-row">
      {#if !either}<span class="number">{at + 1}</span>{/if}
      <span class="grow"><b>{step.text}</b>{#if step.note}<small>{step.note}</small>{/if}</span>
    </li>
  {/each}
</ol>

<style>
  ol {
    padding: 0 14px;
    list-style: none;
  }

  b {
    font-weight: 600;
  }

  .number {
    flex: none;
    width: 1rem;
    color: var(--strong);
    font-weight: 700;
  }
</style>
