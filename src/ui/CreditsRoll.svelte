<script lang="ts">
  import { CREDITS } from './credits'
  import Overlay from './Overlay.svelte'

  /**
   * The credits rolling up slowly, as at a film's end (et-22): only who made what Deck Atlas uses, not the notice or the licence (those
   * are in Settings › About). A tap, Back or the end closes it. With Reduce motion it doesn't roll: a still list.
   */
  const { onClose }: { onClose: () => void } = $props()

  /** Taps in the first second don't close it: one too many of the ten fast ones would close it at once (Norman). */
  const GRACE = 1000
  const opened = performance.now()
  const tap = () => performance.now() - opened > GRACE && onClose()
</script>

<Overlay {onClose}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <div class="roll" role="dialog" aria-modal="true" aria-label="Credits" tabindex="-1" onclick={tap}>
    <div class="film" onanimationend={onClose}>
      <h2>Deck Atlas</h2>
      {#each CREDITS as { name, by, what } (name)}
        <p><small>{what}</small><b>{name}</b>{#if by}<small>{by.trim()}</small>{/if}</p>
      {/each}
    </div>
  </div>
</Overlay>

<style>
  .roll {
    position: relative;
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
    overflow: hidden;
    container-type: size;
    color: var(--text);
    text-align: center;
  }
  /* From just below the bottom edge to just above the top one, at an even pace. */
  .film {
    animation: roll 26s linear forwards;
  }
  @keyframes roll {
    from {
      translate: 0 calc(50cqh + 50%);
    }
    to {
      translate: 0 calc(-50cqh - 50%);
    }
  }
  h2 {
    margin: 0 0 56px;
    font-family: 'STIX Two Math', 'STIX fallback', 'STIX fallback Noto', serif;
    font-size: 28px;
    font-weight: 400;
  }
  p {
    margin: 0 0 40px;
  }
  b {
    display: block;
    font-size: 20px;
  }
  small {
    display: block;
    font-size: 13px;
    color: var(--soft);
  }
</style>
