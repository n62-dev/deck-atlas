<script lang="ts">
  /** "Press back again to exit", after Android's back button at home (`back-button.ts`). Taps go through it. */
  const { inGame }: { inGame: boolean } = $props()
</script>

<p class="exit-hint" class:in-game={inGame} role="status">Press back again to exit</p>

<style>
  /* In a game it sits low between the big numbers and the small fields, clear of the buttons. */
  .exit-hint {
    position: fixed;
    left: 50%;
    bottom: calc(env(safe-area-inset-bottom) + 4.5rem);
    z-index: 80;
    translate: -50% 0;
    margin: 0;
    padding: 0.55rem 1.1rem;
    border: 1px solid rgb(255 255 255 / 0.2);
    border-radius: 999px;
    background: #31353b;
    color: #f1f2f4;
    font-size: 0.875rem;
    font-weight: 600;
    white-space: nowrap;
    pointer-events: none;
    box-shadow: 0 4px 16px rgb(0 0 0 / 0.5);
    animation: exit-hint-in 0.15s ease-out;
  }
  .exit-hint.in-game {
    bottom: calc(env(safe-area-inset-bottom) + 11dvh);
  }
  @keyframes exit-hint-in {
    from {
      opacity: 0;
    }
  }
</style>
