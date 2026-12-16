<script lang="ts">
  import { appUpdate } from './app-update.svelte'
  import Atlas from './features/atlas/Atlas.svelte'
  import Battlefield from './features/battlefield/Battlefield.svelte'
  import { RunningGame } from './features/battlefield/running-game.svelte'
  import Chronicle from './features/chronicle/Chronicle.svelte'
  import { openedToJoin } from './features/settings/join-link'
  import Settings from './features/settings/Settings.svelte'
  import { nearby } from './nearby.svelte'
  import { preferences } from './preferences.svelte'
  import TabBar, { type Tab } from './ui/TabBar.svelte'

  const game = new RunningGame()
  let tab = $state<Tab>('battlefield')

  // A link from a group's QR code, opened on a phone without a group. In a tab that already shows the app such a link only changes the
  // address after the #, so the app listens for that too, and opens Settings anew to take the key.
  let joinLinks = $state(0)
  const followJoinLink = () =>
    void openedToJoin().then(join => {
      if (!join) return
      tab = 'settings'
      joinLinks++
    })
  followJoinLink()
  addEventListener('hashchange', followJoinLink)

  // Read by the stylesheets, which have no other way to know the setting.
  $effect(() => {
    document.documentElement.toggleAttribute('data-reduce-motion', preferences.reducedMotion)
  })
</script>

<main
  class="flex h-dvh w-full flex-col overflow-hidden bg-bg"
  style="padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)"
>
  <div class="min-h-0 flex-1">
    <!-- Only hidden, so that a half-filled start screen survives a look at another tab. -->
    <div class="h-full" hidden={tab !== 'battlefield'}>
      <Battlefield {game} prefs={preferences.values} onPrefs={change => preferences.set(change)} onOpenSettings={() => (tab = 'settings')} />
    </div>
    {#if tab === 'atlas'}
      <Atlas />
    {:else if tab === 'chronicle'}
      <Chronicle />
    {:else if tab === 'settings'}
      {#key joinLinks}
        <Settings {nearby} prefs={preferences.values} onChange={change => preferences.set(change)} />
      {/key}
    {/if}
  </div>

  {#if !game.running}
    {#if appUpdate.ready}
      <div class="flex items-center justify-between gap-4 border-t border-white/10 px-4 py-2" role="status">
        <p class="text-sm text-white">A new version is available.</p>
        <button
          type="button"
          class="min-h-11 flex-shrink-0 rounded-lg bg-accent px-4 text-sm font-bold text-black"
          onclick={appUpdate.install}
        >
          Update
        </button>
      </div>
    {/if}
    <TabBar current={tab} onSelect={selected => (tab = selected)} />
  {/if}
</main>
