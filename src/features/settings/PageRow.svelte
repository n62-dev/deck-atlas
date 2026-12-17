<script lang="ts">
  import { ChevronRight } from '@lucide/svelte'

  /** A row in a list of Settings that opens a page: its name, and "›" at the end. */
  const { label, onOpen }: { label: string; onOpen: () => void } = $props()
</script>

<li>
  <button type="button" onclick={onOpen}><span>{label}</span><ChevronRight size={20} aria-hidden="true" /></button>
</li>

<style>
  button {
    display: flex;
    width: 100%;
    min-height: 3rem;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    border-bottom: 1px solid rgb(255 255 255 / 0.08);
    color: white;
    text-align: left;
    overflow-wrap: anywhere;
  }

  button :global(svg) {
    flex: none;
    color: rgb(255 255 255 / 0.45);
  }
</style>
