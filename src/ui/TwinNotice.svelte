<script lang="ts">
  import type { MergePair } from '../core/merging'
  import Overlay from './Overlay.svelte'

  /**
   * The one notice about a possible duplicate (et-30, Norman): what it is, Check or Close, and whether to mention such pairs again on this
   * phone, as the same switch as in Settings → Display (et-34). Never more than one at a time.
   */
  const { pair, mention, onMention, onCheck, onClose }: {
    pair: MergePair
    mention: boolean
    onMention: (mention: boolean) => void
    onCheck: () => void
    onClose: () => void
  } = $props()

  const [first] = $derived(pair.sides)
  const title = $derived(
    pair.kind === 'players' ? `Two players are called ${first.name}.` : `${first.owner} has two decks with ${first.commanders}.`,
  )
</script>

<Overlay {onClose}>
  <div class="notice" role="dialog" aria-modal="true" aria-labelledby="twin-title">
    <h2 id="twin-title">{title}</h2>
    <p>If they are the same, they can be merged. Every player and deck has merge options on its page.</p>
    <div class="buttons">
      <button type="button" class="tap-area close" onclick={onClose}>Close</button>
      <button type="button" class="tap-area check" onclick={onCheck}>Check</button>
    </div>
    <button type="button" role="switch" aria-checked={mention} class="mention" onclick={() => onMention(!mention)}>
      <span>Mention possible duplicates</span><i aria-hidden="true"></i>
    </button>
  </div>
</Overlay>

<style>
  /* As ConfirmDialog. */
  .notice {
    width: 100%;
    max-width: 24rem;
    padding: 1rem;
    border: 1px solid rgb(255 255 255 / 0.15);
    border-radius: 0.5rem;
    background: var(--color-surface);
    color: white;
    box-shadow: 0 25px 50px -12px rgb(0 0 0 / 0.25);
  }
  h2 {
    margin: 0;
    font-size: 1rem;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  p {
    margin: 0.25rem 0 0;
    color: rgb(255 255 255 / 0.55);
    font-size: 0.875rem;
    line-height: 1.25rem;
  }
  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
    margin-top: 1.25rem;
  }
  button {
    min-height: 2.75rem;
    padding: 0 0.5rem;
    border: 1px solid rgb(255 255 255 / 0.15);
    border-radius: 0.5rem;
    background: none;
    color: rgb(255 255 255 / 0.75);
    font-size: 0.875rem;
    font-weight: 600;
  }
  .check {
    border-color: transparent;
    background: var(--color-accent);
    color: var(--on-strong);
  }
  /* Settings' switch row (Switch.svelte): the label, and the switch at the end; the whole row toggles. */
  .mention {
    display: flex;
    width: 100%;
    align-items: center;
    min-height: 3rem;
    margin-top: 1.25rem;
    padding: 0.25rem 0 0;
    border: 0;
    border-top: 1px solid rgb(255 255 255 / 0.1);
    border-radius: 0;
    color: white;
    font-size: 1rem;
    font-weight: 400;
    text-align: left;
  }
  .mention span {
    margin-right: auto;
  }
  .mention i {
    position: relative;
    flex: none;
    width: 2.5rem;
    height: 1.5rem;
    margin-left: 0.75rem;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.2);
    transition: background 0.15s;
  }
  .mention i::after {
    content: '';
    position: absolute;
    top: 0.25rem;
    left: 0.25rem;
    width: 1rem;
    height: 1rem;
    border-radius: 50%;
    background: white;
    transition: translate 0.15s;
  }
  [aria-checked='true'] i {
    background: var(--color-accent);
  }
  [aria-checked='true'] i::after {
    translate: 1rem 0;
    background: black;
  }
</style>
