<script lang="ts">
  /**
   * The check code of joining by text (docs/members-design.md section 4): both devices show the same 16 characters, and the two people read them out to each other over a video
   * call (or one person compares their own two screens). Only a match goes on; anyone who swapped a code on the way makes them differ.
   */
  const { code, onMatch, onMismatch }: { code: string; onMatch: () => void; onMismatch: () => void } = $props()
</script>

<h2 class="kit-head">Check code</h2>
<div role="status" class="check"><small>Read it out to the other side</small><strong>{code}</strong></div>
<p>Do this over a video call. Go on only if both codes are the same. Anyone who swapped a code on the way shows a different one.</p>
<div class="settings-step">
  <button type="button" class="kit-button primary wide" onclick={onMatch}>Matches</button>
  <button type="button" class="kit-button red wide" onclick={onMismatch}>Does not match</button>
</div>

<style>
  .check {
    margin-top: 0.75rem;
    padding: 16px 10px;
    border-radius: 18px;
    background: var(--tile);
    text-align: center;
    font: 700 24px/1.2 ui-monospace, SFMono-Regular, Menlo, monospace;
    letter-spacing: 0.05em;
  }

  small {
    display: block;
    margin-bottom: 6px;
    font: 600 13px system-ui, sans-serif;
    letter-spacing: 0;
    color: var(--soft);
  }
</style>
