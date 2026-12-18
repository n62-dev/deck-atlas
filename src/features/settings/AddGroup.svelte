<script lang="ts">
  import { Keyboard, Plus, ScanQrCode } from '@lucide/svelte'
  import { onDestroy } from 'svelte'
  import { PressTracker, swallowClick } from '../../ui/press'
  import Overlay from '../../ui/Overlay.svelte'
  import { useKey } from './add-group'
  import { Attempt } from './attempt.svelte'
  import NotSaved from './NotSaved.svelte'
  import Scanner from './Scanner.svelte'

  /**
   * The "+" at the right of Settings' title, the one way to add a group (Norman's pick A2, et-28): a short menu, Scan a QR code / Type a key /
   * Start a new group. A scan tells what the code is: a group this phone has opens, a new one is joined at once (`useKey`), any other code
   * the scanner says isn't a key. `onJoined` opens the group's page when the open group is the one.
   */
  interface Props {
    onType: () => void
    onStart: () => void
    onJoined: () => void
  }

  const { onType, onStart, onJoined }: Props = $props()

  let menu = $state(false)
  let scanning = $state(false)
  const saving = new Attempt()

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

  async function scanned(key: string) {
    scanning = false
    let here = false
    if (await saving.run(async () => void (here = await useKey(key)))) if (here) onJoined()
  }
</script>

<button type="button" class="settings-icon add" aria-label="Add a group" aria-haspopup="menu" aria-expanded={menu} {...tap(() => (menu = true))}>
  <Plus aria-hidden="true" />
</button>
<NotSaved {saving} />

{#if menu}
  <Overlay onClose={() => (menu = false)}>
    <div class="menu" role="menu" aria-label="Add a group">
      <button type="button" role="menuitem" {...tap(() => pick(() => (scanning = true)))}><ScanQrCode aria-hidden="true" />Scan a QR code</button>
      <button type="button" role="menuitem" {...tap(() => pick(onType))}><Keyboard aria-hidden="true" />Type a key</button>
      <hr />
      <button type="button" role="menuitem" {...tap(() => pick(onStart))}><Plus aria-hidden="true" />Start a new group</button>
    </div>
  </Overlay>
{/if}

{#if scanning}
  <Scanner onKey={key => void scanned(key)} onClose={() => (scanning = false)} />
{/if}

<style>
  /* As large as the title's letters, in their colour, and its glyph at the page's edge, where the rows' "›" ends. */
  .add {
    margin: -6px -12px -6px 0;
    color: white;
  }

  :global(.settings) .add :global(svg) {
    width: 26px;
    height: 26px;
  }

  /* Under the "+", at the top right; the page dims behind it. */
  .menu {
    align-self: flex-start;
    min-width: 15.5rem;
    margin: calc(env(safe-area-inset-top) + 3.5rem) 0 0 auto;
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
