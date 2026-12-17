<script lang="ts">
  /**
   * A short message low on the screen for a moment, after saving: `show('Saved')`. It sits low in its area (Atlas), or with `fixed` low on
   * the whole screen (a game's page), above the way back either way.
   */
  const { fixed = false }: { fixed?: boolean } = $props()
  let message = $state('')
  let hide: ReturnType<typeof setTimeout> | undefined
  $effect(() => () => clearTimeout(hide))
  export function show(text: string) {
    message = text
    clearTimeout(hide)
    hide = setTimeout(() => (message = ''), 2600)
  }
</script>

{#if message}<p class="message" class:fixed role="status">{message}</p>{/if}

<style>
  .message {
    position: absolute;
    z-index: 3;
    bottom: max(24px, calc(var(--way-room) + 8px));
    left: 50%;
    max-width: min(90%, 420px);
    margin: 0;
    padding: 12px 18px;
    border-radius: 14px;
    background: var(--raised);
    box-shadow: 0 4px 18px #0008;
    font-size: 15px;
    font-weight: 600;
    text-align: center;
    translate: -50% 0;
    overflow-wrap: anywhere;
    pointer-events: none;
  }
  /* The area ends above the iPhone's home indicator; the screen doesn't. */
  .fixed {
    position: fixed;
    bottom: calc(env(safe-area-inset-bottom) + max(24px, calc(var(--way-room) + 8px)));
  }
</style>
