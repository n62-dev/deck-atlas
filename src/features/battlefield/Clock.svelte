<script lang="ts">
  import { clockText } from './clock'

  /** The game timer on the big button, once a second. */
  const { startedAt }: { startedAt: number } = $props()

  let now = $state(Date.now())
  $effect(() => {
    const tick = setInterval(() => (now = Date.now()), 1000)
    return () => clearInterval(tick)
  })
</script>

<span class="clock">{clockText(now - startedAt)}</span>
