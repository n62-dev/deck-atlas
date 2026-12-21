<script lang="ts">
  import { Info } from '@lucide/svelte'
  import { readCode } from './read-code'

  /**
   * The camera in the page, in the place of the code: it looks for a joining code and hands its text to `accept`, which says whether it is one (another code is told so and the search
   * goes on). Everything stops when the page goes away or the phone is locked or switches apps.
   */
  const { accept, onClose }: { accept: (text: string) => boolean; onClose: () => void } = $props()

  const DENIED = 'The camera isn’t allowed. Join by text instead.'
  const BROKEN = 'The camera didn’t start. Join by text instead.'
  let problem = $state('')
  let otherCode = $state(false)

  const stop = (stream: MediaStream) => stream.getTracks().forEach(track => track.stop())

  /** The rear camera in `video`. All of it stops when the video goes away, whatever closed the page. */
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
        stopReading = readCode(video, { text: accept, other: () => (otherCode = true), failed: () => (problem = BROKEN) })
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

<svelte:document onvisibilitychange={() => document.hidden && onClose()} />

{#if problem}
  <div role="alert" class="settings-result problem"><Info aria-hidden="true" />{problem}</div>
{:else}
  <div class="camera">
    <!-- playsinline and muted, or an iPhone won't show the camera in the page. -->
    <video {@attach camera} playsinline muted autoplay aria-label="Camera"></video>
  </div>
  <p role="status" class:other={otherCode}>{otherCode ? 'That isn’t a Deck Atlas code.' : 'Point the camera at the other device’s code.'}</p>
{/if}

<style>
  .camera {
    position: relative;
    margin: 14px 0 6px;
    aspect-ratio: 1;
    border-radius: 18px;
    background: #000;
    overflow: hidden;
  }

  .camera::after {
    content: '';
    position: absolute;
    inset: 18%;
    border: 3px solid var(--strong);
    border-radius: 18px;
    opacity: 0.8;
    pointer-events: none;
  }

  video {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .other {
    color: var(--color-accent-2);
  }
</style>
