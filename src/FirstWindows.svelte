<script lang="ts">
  import { unseenNews, type NewsLine } from './core/whats-new'
  import { db } from './db/database'
  import { isAdmin } from './db/game-admin'
  import { markNewsSeen, newsSeen } from './db/whats-new'
  import OledQuestion from './features/settings/OledQuestion.svelte'
  import { preferences } from './preferences.svelte'
  import { openLayers } from './ui/close-on-back'
  import WhatsNew from './WhatsNew.svelte'

  /** The windows that come by themselves, once on each phone: the burn-in question at the first start, and "What’s new" after an update. */
  interface Props {
    /** The burn-in question may come: no game runs, and the app didn't start anew for another group. */
    mayAsk: boolean
    /** On home with nothing open (`atRest` in screen-levels.ts): only there "What’s new" comes. */
    atRest: boolean
  }

  const { mayAsk, atRest }: Props = $props()
  const unanswered = $derived(preferences.values.oled === null)

  // The question is open until it was answered, so this phone is new to the app: nothing in it is news.
  if (preferences.values.oled === null) markNewsSeen()

  let news = $state<NewsLine[] | null>(null)
  /** Closed in this window: not again, also where the storage refused to keep it. */
  let closed = $state(false)
  $effect(() => {
    if (!atRest || unanswered || closed || !unseenNews(newsSeen(), true)) return
    let left = false
    // The lines are chosen once, before the window opens, so they don't change while it is read.
    void isAdmin(db)
      .catch(() => false)
      .then(admin => {
        if (!left && openLayers() === 0) news = unseenNews(newsSeen(), admin)
      })
    return () => (left = true)
  })
  function close() {
    markNewsSeen()
    closed = true
    news = null
  }
</script>

{#if unanswered && mayAsk}
  <OledQuestion onAnswer={oled => preferences.set({ oled })} />
{:else if news}
  <WhatsNew lines={news} onClose={close} />
{/if}
