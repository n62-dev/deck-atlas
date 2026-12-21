<script lang="ts">
  import type { Snippet } from 'svelte'
  import './members.css'

  /**
   * A step of a flow across two phones (docs/ui-kit.md, "Step label"): a small blue "Step 1" above the step's main element, so that each person sees whose turn it is. Either a main
   * button (`label`, `onclick`) or, as `children`, a status the person waits for. Without `n` (text mode) no label. A screen reader reads "Step 1" and then the button or the status.
   */
  const { n, label, disabled = false, onclick, children }: { n?: 1 | 2 | 3; label?: string; disabled?: boolean; onclick?: () => void; children?: Snippet } = $props()
</script>

{#if n}<p class="step-label">Step {n}</p>{/if}
{#if children}
  {@render children()}
{:else}
  <button type="button" class="kit-button primary wide" {disabled} {onclick}>{label}</button>
{/if}
