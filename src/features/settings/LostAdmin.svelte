<script lang="ts">
  import { allowCamera, cameraAllowed } from './camera-address'

  /** On the new device while it waits for the group and the admin's device is missing: it looks again by itself (`LOOK_AGAIN`); allowing the camera helps at the next look (`camera-address.ts`). */
  const { name }: { name: string } = $props()

  /** Allowed, or asked: there is no use in asking again. */
  let asked = $state(false)
  void cameraAllowed().then(allowed => (asked ||= allowed))
</script>

<div class="box">
  <p role="status">The connection to {name} dropped. Looking again…</p>
  {#if !asked}<p>Allowing the camera helps the devices connect.</p>{/if}
</div>
{#if !asked}
  <div class="settings-step"><button type="button" class="kit-button primary wide" onclick={() => ((asked = true), void allowCamera())}>Allow the camera</button></div>
{/if}
