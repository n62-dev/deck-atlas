<script lang="ts">
  import Overlay from '../../ui/Overlay.svelte'
  import { readKey } from './read-key'

  interface Props {
    onKey: (key: string) => void
    onClose: () => void
  }

  const { onKey, onClose }: Props = $props()

  const DENIED = 'The camera isn’t allowed. Type the key instead.'
  const BROKEN = 'The camera didn’t start. Type the key instead.'
  let problem = $state('')
  let otherCode = $state(false)

  const stop = (stream: MediaStream) => stream.getTracks().forEach(track => track.stop())

  /** The rear camera in `video`. All of it stops when the video goes away, whatever closed the window. */
  function camera(video: HTMLVideoElement) {
    let stream: MediaStream | undefined
    let stopReading = () => {}
    let gone = false
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(
      started => {
        stream = started
        if (gone) return stop(started)
        video.srcObject = started
        video.play().catch(() => {})
        stopReading = readKey(video, { key: onKey, other: () => (otherCode = true), failed: () => (problem = BROKEN) })
      },
      (error: unknown) => (problem = error instanceof DOMException && error.name === 'NotAllowedError' ? DENIED : BROKEN)
    )
    return () => {
      gone = true
      stopReading()
      if (stream) stop(stream)
    }
  }
</script>

<!-- A phone that is locked or switches apps gives the camera back at once. -->
<svelte:document onvisibilitychange={() => document.hidden && onClose()} />

<Overlay {onClose}>
  <div
    class="w-full max-w-sm rounded-lg border border-white/15 bg-surface p-4 text-white shadow-2xl"
    role="dialog"
    aria-modal="true"
    aria-labelledby="scanner-title"
  >
    <h2 id="scanner-title" class="text-base font-semibold">Scan QR code</h2>
    {#if problem}
      <p role="alert" class="mt-2 text-sm leading-5 text-accent-2">{problem}</p>
    {:else}
      <!-- playsinline and muted, or an iPhone won't show the camera in the page. -->
      <video {@attach camera} class="mt-3 aspect-square w-full rounded-md bg-black object-cover" playsinline muted autoplay></video>
      <p role="status" class="mt-2 text-sm leading-5 {otherCode ? 'text-accent-2' : 'text-white/55'}">
        {otherCode ? 'That isn’t a Deck Atlas key.' : 'Point it at the QR code under “Show the key” on a phone in the group.'}
      </p>
    {/if}
    <button
      type="button"
      class="mt-4 min-h-11 w-full rounded-lg border border-white/15 text-sm font-semibold text-white/75"
      onclick={onClose}
    >
      Close
    </button>
  </div>
</Overlay>
