<script lang="ts">
  import { Plus, ScanQrCode } from '@lucide/svelte'
  import { onDestroy } from 'svelte'
  import { PressTracker, swallowClick } from '../../ui/press'
  import Overlay from '../../ui/Overlay.svelte'

  /**
   * "+ Group" at the right of Settings' title (C2, et-44), the one way to add a group (Norman's pick A2, et-28): a short menu, Join a group / Start a new group.
   * Joining is by the two scans, or by text (`JoinGroup.svelte`).
   */
  interface Props {
    onJoin: () => void
    onStart: () => void
  }

  const { onJoin, onStart }: Props = $props()

  let menu = $state(false)

  /**
   * The "+" and the menu's items act as the finger lifts, for each finger apart, so a tap counts also while another finger rests on the
   * screen, when the browser sends no click; the click that follows opens nothing under it. Keys' clicks act. The mouse events a finger's
   * press brings after it are left out, so the field of the page it opens keeps its focus (E4-7): they came after the page was there, and
   * a press on its hint took the focus away.
   */
  const presses = new PressTracker()
  onDestroy(() => presses.cancelAll())
  function tap(action: () => void) {
    const act = () => (swallowClick(), action())
    return {
      onpointerdown: (event: PointerEvent) => {
        if (event.button !== 0) return
        event.preventDefault()
        presses.start(event.pointerId, act)
      },
      onpointerup: (event: PointerEvent) => presses.end(event.pointerId),
      onpointerleave: (event: PointerEvent) => presses.cancel(event.pointerId),
      onpointercancel: (event: PointerEvent) => presses.cancel(event.pointerId),
      onclick: (event: MouseEvent) => event.detail === 0 && action(),
    }
  }

  function pick(next: () => void) {
    menu = false
    next()
  }
</script>

<button type="button" class="kit-button primary add" aria-label="Add a group" aria-haspopup="menu" aria-expanded={menu} {...tap(() => (menu = true))}>
  + Group
</button>

{#if menu}
  <Overlay onClose={() => (menu = false)}>
    <div class="menu" role="menu" aria-label="Add a group">
      <button type="button" role="menuitem" {...tap(() => pick(onJoin))}><ScanQrCode aria-hidden="true" />Join a group</button>
      <hr />
      <button type="button" role="menuitem" {...tap(() => pick(onStart))}><Plus aria-hidden="true" />Start a new group</button>
    </div>
  </Overlay>
{/if}

<style>
  /* A worded pill in the app's blue, as Atlas's "+ Deck" (C2). */
  .add {
    flex: none;
  }

  /* Under "+ Group", at the top right; the page dims behind it. */
  .menu {
    align-self: flex-start;
    min-width: 15.5rem;
    margin: calc(env(safe-area-inset-top) + 4.625rem) 0 0 auto;
    padding: 0.375rem 0;
    border: 1px solid rgb(255 255 255 / 0.12);
    border-radius: 0.75rem;
    background: var(--tile);
    box-shadow: 0 12px 36px rgb(0 0 0 / 0.6);
  }

  .menu button {
    display: flex;
    width: 100%;
    align-items: center;
    gap: 0.875rem;
    min-height: 3rem;
    padding: 0 1rem;
    color: white;
    font-size: 1rem;
    text-align: left;
  }

  .menu button:active {
    background: var(--raised);
  }

  .menu :global(svg) {
    flex: none;
    width: 20px;
    height: 20px;
    color: rgb(255 255 255 / 0.7);
  }

  hr {
    margin: 0.25rem 0;
    border: 0;
    border-top: 1px solid rgb(255 255 255 / 0.08);
  }
</style>
