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
  import { guardBack } from './ui/back-button'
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

  // Android's back button: home is the Battlefield tab, and the end of a game is a screen above the table.
  let exitHint = $state(false)
  $effect(() =>
    guardBack({
      atHome: () => tab === 'battlefield' && !game.ending,
      goBack: () => (tab === 'battlefield' ? game.backToGame() : (tab = 'battlefield')),
      showExitHint: shown => (exitHint = shown),
    })
  )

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

  {#if exitHint}
    <p class="exit-hint" class:in-game={game.running} role="status">Press back again to exit</p>
  {/if}
</main>

<style>
  /* Taps go through it. In a game it sits low between the big numbers and the small fields, clear of the buttons. */
  .exit-hint {
    position: fixed;
    left: 50%;
    bottom: calc(env(safe-area-inset-bottom) + 4.5rem);
    z-index: 80;
    translate: -50% 0;
    margin: 0;
    padding: 0.55rem 1.1rem;
    border: 1px solid rgb(255 255 255 / 0.2);
    border-radius: 999px;
    background: #31353b;
    color: #f1f2f4;
    font-size: 0.875rem;
    font-weight: 600;
    white-space: nowrap;
    pointer-events: none;
    box-shadow: 0 4px 16px rgb(0 0 0 / 0.5);
    animation: exit-hint-in 0.15s ease-out;
  }
  .exit-hint.in-game {
    bottom: calc(env(safe-area-inset-bottom) + 11dvh);
  }
  @keyframes exit-hint-in {
    from {
      opacity: 0;
    }
  }
</style>
