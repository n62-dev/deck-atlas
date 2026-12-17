<script lang="ts">
  import CreditsRoll from './CreditsRoll.svelte'

  /**
   * The top of home, as in mockups/3-atlas.html: "Deck Atlas" in Philosopher Bold (Norman's F4, et-22; only here), and the group's name
   * under it once there is one. Ten taps on the title, each within two seconds of the one before, roll the credits; the taps do nothing else.
   */
  const { groupName }: { groupName: string | null } = $props()

  const TAPS = 10
  const WITHIN = 2000
  let taps = 0
  let last = 0
  let rolling = $state(false)
  function tap() {
    const now = performance.now()
    taps = now - last < WITHIN ? taps + 1 : 1
    last = now
    if (taps === TAPS) [taps, rolling] = [0, true]
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<h1 onclick={tap}>Deck Atlas</h1>
{#if groupName}<p>{groupName}</p>{/if}
{#if rolling}<CreditsRoll onClose={() => (rolling = false)} />{/if}

<style>
  /* Self-hosted (public/fonts, with its licence), no outside request. Until it has loaded the title shows in a system font scaled to the
     same width, on a line of fixed height, so nothing moves when it swaps. */
  @font-face {
    font-family: 'Philosopher';
    font-weight: 700;
    font-display: swap;
    src: url('/fonts/philosopher-latin-700-normal.woff2') format('woff2');
  }
  @font-face {
    font-family: 'Philosopher fallback';
    font-weight: 700;
    src: local('Arial Bold'), local('Arial-BoldMT'), local('Helvetica Bold'), local('Roboto Bold'), local('Roboto-Bold');
    size-adjust: 90%;
  }
  h1 {
    margin: 0;
    font-family: 'Philosopher', 'Philosopher fallback', system-ui, sans-serif;
    font-size: 28px;
    font-weight: 700;
    line-height: 34px;
    text-align: center;
    touch-action: manipulation;
  }
  p {
    margin: 2px 0 0;
    font-size: 14px;
    color: var(--soft);
    text-align: center;
    overflow-wrap: anywhere;
  }
</style>
