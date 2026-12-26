<script lang="ts">
  import { Info } from '@lucide/svelte'
  import './members.css'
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
  <div class="camera pair-box">
    <!-- playsinline and muted, or an iPhone won't show the camera in the page. -->
    {#each ['top left', 'top right', 'bottom left', 'bottom right'] as corner (corner)}<i class="corner {corner}" aria-hidden="true"></i>{/each}
    <video {@attach camera} playsinline muted autoplay aria-label="Camera"></video>
  </div>
  {#if otherCode}<p role="status" class="other">That isn’t a Deck Atlas code.</p>{/if}
{/if}

<style>
  .camera {
    position: relative;
    background: #000;
  }

  /* Four marks near the corners, so that it reads as a viewfinder (Norman, 2026-12-26). */
  .corner {
    position: absolute;
    z-index: 1;
    width: 34px;
    height: 34px;
    border: 0 solid var(--strong);
    pointer-events: none;
  }

  .top {
    top: 14px;
    border-top-width: 3px;
  }

  .bottom {
    bottom: 14px;
    border-bottom-width: 3px;
  }

  .left {
    left: 14px;
    border-left-width: 3px;
  }

  .right {
    right: 14px;
    border-right-width: 3px;
  }

  .top.left {
    border-top-left-radius: 12px;
  }

  .top.right {
    border-top-right-radius: 12px;
  }

  .bottom.left {
    border-bottom-left-radius: 12px;
  }

  .bottom.right {
    border-bottom-right-radius: 12px;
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
