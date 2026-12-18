<script lang="ts">
  /**
   * The card of an area with nothing to show yet, under its title (et-34): Atlas's "No decks yet", Chronicle's "No games yet", and "No group
   * yet" in Battlefield, Atlas and Chronicle. A title, an optional line, and one button in the app's blue.
   */
  const { title, line, action, onAction }: { title: string; line?: string; action: string; onAction: () => void } = $props()
</script>

<div class="empty">
  <h2>{title}</h2>
  {#if line}<p>{line}</p>{/if}
  <button type="button" onclick={onAction}>{action}</button>
</div>

<style>
  .empty {
    margin-top: 26px;
    padding: 28px 20px;
    border-radius: 20px;
    background: var(--tile);
    color: var(--text);
    text-align: center;
  }
  h2 {
    margin: 0 0 6px;
    font-size: 1.25rem;
    font-weight: 700;
  }
  p {
    margin: 0;
    color: var(--soft);
    font-size: 15px;
    line-height: 1.4;
  }
  button {
    min-height: 48px;
    margin-top: 16px;
    padding: 0 18px;
    border: 0;
    border-radius: 14px;
    background: var(--strong);
    color: var(--on-strong);
    font-size: 15px;
    font-weight: 700;
  }
</style>
