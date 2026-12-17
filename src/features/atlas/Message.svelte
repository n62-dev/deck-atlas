<script lang="ts">
  /** A message low on Atlas for a moment, after saving. */
  let message = $state('')
  let hide: ReturnType<typeof setTimeout>
  export function show(text: string) {
    message = text
    clearTimeout(hide)
    hide = setTimeout(() => (message = ''), 2600)
  }
</script>

{#if message}<p class="message" role="status">{message}</p>{/if}

<style>
  .message {
    position: absolute;
    z-index: 3;
    bottom: 24px;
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
</style>
