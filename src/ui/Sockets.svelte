<script lang="ts">
  import { fade } from 'svelte/transition'

  /**
   * The places of the orbs round the device on home (Norman's S2, et-22): a beam from the device's rim to the middle of each place, ending
   * in a filled 20 px socket in the beam's grey. The orb sits on it and hides it; an orb that leaves (flies to the way back, fades) leaves
   * the socket showing. `angles` are the places, degrees clockwise from the top: the portals', or the type orbs' while choosing. A place
   * both have keeps its beam; one that only one of them has fades in or out, never turns (a turning beam would sweep through the seat
   * lights). Decoration: no taps.
   */
  const { angles }: { angles: number[] } = $props()

  const still = () => document.documentElement.hasAttribute('data-reduce-motion')
  const appear = (node: Element) => fade(node, { duration: still() ? 0 : 300 })
</script>

{#each angles as angle (angle)}
  <span class="beam" style:--a="{angle}deg" transition:appear><i class="socket"></i></span>
{/each}

<style>
  .beam {
    left: 50%;
    bottom: 50%;
    width: 2px;
    height: var(--r);
    translate: -50% 0;
    transform-origin: 50% 100%;
    rotate: var(--a);
    pointer-events: none;
    background: linear-gradient(to top, transparent calc(var(--d) / 2), #5b6069 0);
  }
  .socket {
    position: absolute;
    left: 50%;
    top: 0;
    width: 20px;
    height: 20px;
    translate: -50% -50%;
    border-radius: 50%;
    background: #5b6069;
  }
</style>
