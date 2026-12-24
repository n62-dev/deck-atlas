<script lang="ts">
  /**
   * On the new device while it waits for the group and the admin's device is missing: it looks again by itself (`LOOK_AGAIN`). Without the camera allowed the browser hides this
   * phone's address in the Wi-Fi, and after the Wi-Fi went away and came back the two may then never connect again (docs/data-and-sync.md, "After the trial"; seen on an S8+,
   * 24 Dec 2026). Allowing it helps at the next look; the picture is not used, and the camera goes off at once.
   */
  const { name }: { name: string } = $props()

  /** Allowed, or there is no use in asking (no camera, or not allowed). */
  let asked = $state(false)
  const permission = navigator.permissions?.query({ name: 'camera' as PermissionName })
  // A browser that doesn't know this permission is asked by the button.
  permission?.then(found => found.state === 'granted' && (asked = true), () => {})

  async function allow() {
    asked = true
    const stream = await navigator.mediaDevices?.getUserMedia({ video: true }).catch(() => null)
    stream?.getTracks().forEach(track => track.stop())
  }
</script>

<div class="box">
  <p role="status">The connection to {name} dropped. Looking again…</p>
  {#if !asked}<p>Allowing the camera helps the devices connect.</p>{/if}
</div>
{#if !asked}<div class="settings-step"><button type="button" class="kit-button primary wide" onclick={() => void allow()}>Allow the camera</button></div>{/if}
