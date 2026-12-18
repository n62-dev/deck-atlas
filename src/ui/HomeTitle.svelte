<script lang="ts">
  import CreditsRoll from './CreditsRoll.svelte'

  /**
   * The top of home, as in mockups/3-atlas.html: "Deck Atlas" in STIX Two Math (Norman, 2026-12-18; Philosopher Bold before, F4, et-22; only here), and the group's name
   * under it once there is one. Ten taps on the title, each within two seconds of the one before, roll the credits; the taps do nothing else.
   * With several groups on the phone, a tap on the name opens their list (`onGroups`, et-28).
   */
  const { groupName, onGroups }: { groupName: string | null; onGroups: (() => void) | null } = $props()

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
{#if groupName && onGroups}
  <button type="button" class="tap-area name" aria-label="{groupName}: your groups" onclick={onGroups}>{groupName}</button>
{:else if groupName}<p>{groupName}</p>{/if}
{#if rolling}<CreditsRoll onClose={() => (rolling = false)} />{/if}

<style>
  /* Self-hosted (public/fonts, with its licence), no outside request. Until it has loaded the title shows in a system font scaled to the
     same width, on a line of fixed height, so nothing moves when it swaps. */
  @font-face {
    font-family: 'STIX Two Math';
    font-display: swap;
    src: url('/fonts/stix-two-math-latin-400.woff') format('woff');
  }
  @font-face {
    font-family: 'STIX fallback';
    src: local('Times New Roman'), local('TimesNewRomanPSMT'), local('Liberation Serif'), local('Times');
    size-adjust: 105%;
  }
  @font-face {
    font-family: 'STIX fallback Noto';
    src: local('Noto Serif'), local('NotoSerif');
    size-adjust: 93%;
  }
  h1 {
    margin: 0;
    font-family: 'STIX Two Math', 'STIX fallback', 'STIX fallback Noto', serif;
    font-size: 28px;
    font-weight: 400;
    line-height: 34px;
    text-align: center;
    touch-action: manipulation;
  }
  p,
  .name {
    display: block;
    margin: 2px auto 0;
    font-size: 14px;
    color: var(--soft);
    text-align: center;
    overflow-wrap: anywhere;
  }

  /* Its tap area reaches 48 px round it (tap-area), without moving it. */
  .name {
    min-height: 24px;
    padding: 0 12px;
    border: 0;
    background: none;
    touch-action: manipulation;
  }
</style>
