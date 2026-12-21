<script lang="ts">
  import type { Snippet } from 'svelte'
  import TopBar from '../../ui/TopBar.svelte'

  /**
   * One of Settings' pages: the shared top bar (et-44, C3), "‹ Back" and the title, then the page. Android's back button goes the same
   * way (App.svelte). A "?" goes beside the row or heading it explains, not the title; `action` is an icon at the end of Back's line, such as
   * the group's Rename (et-26).
   */
  interface Props {
    title: string
    onBack: () => void
    action?: Snippet
    /** Greys Back while leaving would do harm (an add that runs). */
    backDisabled?: boolean
    children: Snippet
  }

  const { title, onBack, action, backDisabled = false, children }: Props = $props()
</script>

<TopBar {title} {onBack} {backDisabled} icons={action} />
{@render children()}
