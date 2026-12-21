<script lang="ts">
  /**
   * A main button of the scan flow, numbered in the order the two people press them across both devices: (1) the admin's "Scan", (2) the new device's "Next", (3) its "Scan", (4) its
   * "Join", (5) the admin's "Add". The number is a small round badge before the label; a screen reader reads "Step 1, Scan".
   */
  const { n, label, disabled = false, onclick }: { n: 1 | 2 | 3 | 4 | 5; label: string; disabled?: boolean; onclick: () => void } = $props()
</script>

<button type="button" class="kit-button primary wide" aria-label="Step {n}, {label}" {disabled} {onclick}><span class="badge" aria-hidden="true">{n}</span>{label}</button>

<style>
  .badge {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: 22px;
    height: 22px;
    border: 1.5px solid currentColor;
    border-radius: 50%;
    font-size: 13px;
    line-height: 1;
  }
</style>
