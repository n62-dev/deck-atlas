<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Props {
    label: string
    corner: 'left' | 'right'
    /** Short text on the button's edge. */
    badge?: string
    badgeClass?: string
    onclick: () => void
    children: Snippet
  }

  const { label, corner, badge, badgeClass = '', onclick, children }: Props = $props()
</script>

<button
  type="button"
  aria-label={label}
  class="corner-button absolute bottom-2 {corner === 'left' ? 'left-2' : 'right-2'}"
  {onclick}
>
  {@render children()}
  {#if badge}
    <span
      class="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-0.5 text-[10px] font-bold text-white shadow-sm {badgeClass}"
    >
      {badge}
    </span>
  {/if}
</button>

<style>
  .corner-button {
    display: flex;
    height: 2rem;
    width: 2rem;
    align-items: center;
    justify-content: center;
    border: 1px solid rgb(255 255 255 / 0.16);
    border-radius: 9999px;
    background: rgb(0 0 0 / 0.48);
    color: rgb(255 255 255 / 0.76);
    backdrop-filter: blur(8px);
    transition: border-color 150ms, background-color 150ms, color 150ms;
  }

  .corner-button:hover,
  .corner-button:focus-visible {
    border-color: rgb(255 255 255 / 0.35);
    background: rgb(0 0 0 / 0.64);
    color: white;
    outline: none;
  }
</style>
