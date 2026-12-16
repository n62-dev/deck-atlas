<script lang="ts">
  import { appUpdate } from './app-update.svelte'
  import { teamsInColumns } from './core/game-types'
  import { whenPlayed, type LastGame } from './core/last-game'
  import { amoledMode } from './core/preferences'
  import { db, live } from './db/database'
  import { readLastGame } from './db/last-game'
  import Atlas from './features/atlas/Atlas.svelte'
  import Battlefield from './features/battlefield/Battlefield.svelte'
  import NewGame from './features/battlefield/NewGame.svelte'
  import { RunningGame } from './features/battlefield/running-game.svelte'
  import { StartSetup } from './features/battlefield/start-setup.svelte'
  import { seatLights } from './features/battlefield/table-layout'
  import Chronicle from './features/chronicle/Chronicle.svelte'
  import { openedToJoin } from './features/settings/join-link'
  import OledQuestion from './features/settings/OledQuestion.svelte'
  import Settings from './features/settings/Settings.svelte'
  import { nearby } from './nearby.svelte'
  import { preferences } from './preferences.svelte'
  import type { Area } from './ui/areas'
  import { guardBack } from './ui/back-button'
  import Home from './ui/Home.svelte'
  import TabBar from './ui/TabBar.svelte'
  import WayBack from './ui/WayBack.svelte'

  const game = new RunningGame()
  const startSetup = new StartSetup()
  /** The bar with 4 tabs instead of the atlas device. Then there is no home, and Battlefield takes its place. */
  const tabs = $derived(preferences.values.home === 'tabs')
  /** The area that fills the screen; null is home, the atlas device. A running game opens on its table. */
  let area = $state<Area | null>(preferences.values.home === 'tabs' || game.running ? 'battlefield' : null)
  /** The window for a new game is open on top of the atlas, opened from home or from the start table, where its Back returns to. */
  let choosing = $state<'home' | 'table' | null>(null)
  /** The deck whose page is open in Atlas, the first inner screen there; back closes it. */
  let openDeck = $state<string | null>(null)
  /** The form for a deck is open in Atlas, above the deck's page or the list; back closes it. */
  let editingDeck = $state(false)
  /** The style is being entered, above the deck's form; back goes to the form. */
  let stylingDeck = $state(false)
  /**
   * For the line about it at home. The query reads every game and runs again after every write, also every Wi-Fi message, so it is open only
   * while home is shown (docs/scaling-review.md, finding 1).
   */
  let latest = $state<LastGame | null>(null)
  $effect(() => {
    if (area !== null) return
    const query = live(() => readLastGame(db)).subscribe(value => value !== undefined && (latest = value))
    return () => query.unsubscribe()
  })

  /** To an area, or home with null. */
  function go(to: Area | null) {
    choosing = null
    openDeck = null
    editingDeck = false
    stylingDeck = false
    area = to ?? (tabs ? 'battlefield' : null)
  }
  /** Battlefield, the device's core: the window for a new game first, unless there is no start screen to choose for. */
  function openBattlefield() {
    if (startSetup.current && !game.running) chooseGame('home')
    else go('battlefield')
  }
  function chooseGame(from: 'home' | 'table') {
    area = null
    choosing = from
  }
  function closeWindow() {
    const from = choosing
    choosing = null
    if (from === 'table' || tabs) area = 'battlefield'
  }
  // Switched to the tab bar while at home: Battlefield is home now.
  $effect(() => {
    if (tabs && area === null && choosing === null) area = 'battlefield'
  })

  // A link from a group's QR code, opened on a phone without a group. In a tab that already shows the app such a link only changes the
  // address after the #, so the app listens for that too, and opens Settings anew to take the key.
  let joinLinks = $state(0)
  const openedByLink = location.hash.startsWith('#join=')
  const followJoinLink = () =>
    void openedToJoin().then(join => {
      if (!join) return
      go('settings')
      joinLinks++
    })
  followJoinLink()
  addEventListener('hashchange', followJoinLink)

  // Android's back button. Home is the atlas device (with the tab bar, the Battlefield tab), and a running game, whose end is a screen above
  // the table. From the start table back goes to the window for a new game, and from there home. A deck's style goes back to its form,
  // the form to the deck's page or the list, and a deck's page to the list.
  let exitHint = $state(false)
  $effect(() =>
    guardBack({
      atHome: () => (game.running ? !game.ending : choosing === null && area === (tabs ? 'battlefield' : null)),
      goBack: () => {
        if (game.ending) game.backToGame()
        else if (choosing) closeWindow()
        else if (area === 'atlas' && stylingDeck) stylingDeck = false
        else if (area === 'atlas' && editingDeck) editingDeck = false
        else if (area === 'atlas' && openDeck !== null) openDeck = null
        else if (area === 'battlefield' && !tabs && startSetup.current) chooseGame('home')
        else go(null)
      },
      showExitHint: shown => (exitHint = shown),
    })
  )

  // Read by the stylesheets, which have no other way to know the settings.
  $effect(() => {
    document.documentElement.toggleAttribute('data-reduce-motion', preferences.reducedMotion)
    document.documentElement.toggleAttribute('data-amoled', amoledMode(preferences.values))
  })

  // Whether the phone has an OLED screen, asked once at first start: never during a game, and never when a QR code's link opened the app
  // to join a group (then at the next start).
  const askOled = $derived(preferences.values.oled === null && !game.running && !openedByLink && joinLinks === 0)
</script>

<main
  class="flex h-dvh w-full flex-col overflow-hidden bg-bg"
  style="padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)"
>
  <!-- Moving between areas is a quick plain fade, with the atlas device; none with the tab bar or with reduce motion. -->
  <div class="relative min-h-0 flex-1" class:fade={!tabs}>
    {#if area === null}
      <Home
        choosing={choosing !== null}
        lights={choosing && startSetup.current ? seatLights(startSetup.current.seats.length, teamsInColumns(startSetup.current.type)) : []}
        lastGame={latest ? { when: whenPlayed(latest.playedAt, new Date()), text: latest.text } : null}
        onGo={go}
        onCore={openBattlefield}
      />
    {/if}
    <!-- Only hidden, so that a half-filled start screen survives a look at another area. -->
    <div class="area" hidden={area !== 'battlefield'}>
      <Battlefield
        {game}
        prefs={preferences.values}
        table={startSetup}
        onOpenSettings={() => go('settings')}
        onChooseGame={() => chooseGame('table')}
      />
    </div>
    {#if area === 'atlas'}
      <div class="area"><Atlas bind:openDeck bind:editing={editingDeck} bind:styling={stylingDeck} /></div>
    {:else if area === 'chronicle'}
      <div class="area"><Chronicle /></div>
    {:else if area === 'settings'}
      <div class="area">
        {#key joinLinks}
          <Settings {nearby} prefs={preferences.values} onChange={change => preferences.set(change)} gameRunning={game.running} />
        {/key}
      </div>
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
    {#if tabs}
      {#if !choosing}<TabBar current={area} onSelect={go} />{/if}
    {:else if area !== null}
      <WayBack onGo={go} />
    {/if}
  {/if}

  {#if choosing && startSetup.current}
    <NewGame
      setup={startSetup.current}
      prefs={preferences.values}
      onSetup={next => (startSetup.current = next)}
      onPrefs={change => preferences.set(change)}
      onBack={closeWindow}
      onTable={() => go('battlefield')}
    />
  {/if}

  {#if askOled}
    <OledQuestion onAnswer={oled => preferences.set({ oled })} />
  {/if}

  {#if exitHint}
    <p class="exit-hint" class:in-game={game.running} role="status">Press back again to exit</p>
  {/if}
</main>

<style>
  .area {
    height: 100%;
  }
  .fade .area {
    animation: area-in 0.14s;
  }
  @keyframes area-in {
    from {
      opacity: 0;
    }
  }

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
