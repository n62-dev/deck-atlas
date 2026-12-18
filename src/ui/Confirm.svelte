<script lang="ts">
  import { onMount, type Snippet } from 'svelte'
  import './confirm.css'

  /**
   * A question before something is done, in the one look of confirm.css (et-36): the title, what happens, then `keep` (the safe choice, the
   * main button, focused) and `act`. `tone` says how the action looks: plain; `loses` in red text, as it loses something; `final` red, as it
   * can't be undone on any phone. `children` lies between the lines and the buttons (the typed name of ConfirmDialog), and a field there takes
   * the focus instead. `dialog` makes it the window of an overlay.
   */
  interface Props {
    title: string
    lines: string[]
    keep: string
    act: string
    tone?: 'plain' | 'loses' | 'final'
    actDisabled?: boolean
    dialog?: boolean
    onKeep: () => void
    onAct: () => void
    children?: Snippet
  }

  const { title, lines, keep, act, tone = 'plain', actDisabled = false, dialog = false, onKeep, onAct, children }: Props = $props()

  const id = $props.id()
  let box: HTMLElement
  let keepButton: HTMLButtonElement
  // Without scrolling: a question at the end of a page comes into view on its own terms (intoView), and the merge's stays where it is.
  onMount(() => (box.querySelector<HTMLElement>('input') ?? keepButton).focus({ preventScroll: true }))
</script>

<div
  bind:this={box}
  class="confirm"
  role={dialog ? 'dialog' : 'group'}
  aria-modal={dialog || undefined}
  aria-labelledby="{id}-title"
  aria-describedby={lines.length ? `${id}-lines` : undefined}
>
  <h2 id="{id}-title" class="confirm-title">{title}</h2>
  <div id="{id}-lines">
    {#each lines as line, i (i)}<p class="confirm-line">{line}</p>{/each}
  </div>
  {@render children?.()}
  <div class="confirm-buttons">
    <button type="button" bind:this={keepButton} class="tap-area main" onclick={onKeep}>{keep}</button>
    <button type="button" class="tap-area {tone}" disabled={actDisabled} onclick={onAct}>{act}</button>
  </div>
</div>
