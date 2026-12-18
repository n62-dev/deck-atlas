<script lang="ts">
  import { onDestroy, tick } from 'svelte'
  import { ChronicleScreens } from './chronicle-screens.svelte'
  import { countFor, GAME_TYPES, lineFor, MODES, type GameType } from './core/game-types'
  import { amoledMode } from './core/preferences'
  import Atlas from './features/atlas/Atlas.svelte'
  import Battlefield from './features/battlefield/Battlefield.svelte'
  import NewGame from './features/battlefield/NewGame.svelte'
  import { RunningGame } from './features/battlefield/running-game.svelte'
  import { retype } from './features/battlefield/start'
  import { StartSetup } from './features/battlefield/start-setup.svelte'
  import Chronicle, { showDeckGames, showGames } from './features/chronicle/Chronicle.svelte'
  import { openedToJoin } from './features/settings/join-link'
  import OledQuestion from './features/settings/OledQuestion.svelte'
  import Settings, { pageBelow, type SettingsPage } from './features/settings/Settings.svelte'
  import { HomeLines } from './home-lines.svelte'
  import { nearby } from './nearby.svelte'
  import { preferences } from './preferences.svelte'
  import { screenLevels } from './screen-levels'
  import type { Area } from './ui/areas'
  import { guardBack } from './ui/back-button'
  import ExitHint from './ui/ExitHint.svelte'
  import Home from './ui/Home.svelte'
  import { settle } from './ui/settle'
  import TabBar from './ui/TabBar.svelte'
  import UpdateBar from './UpdateBar.svelte'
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
  /** The page open in Settings above its first page; back goes one level down. */
  let settingsPage = $state<SettingsPage>(null)
  /** Chronicle's inner screens: its pages, and a deck's page opened from there in Atlas, which goes back there when it closes. */
  const chronicle = new ChronicleScreens((to, deck) => ((area = to), (openDeck = deck ?? null)))
  const homeLines = new HomeLines(() => area === null)
  /** An area just came in: a page that comes with it (a deck from Chronicle, a game from home or from a deck) fades in with the area only. */
  let entering = $state(false)
  $effect.pre(() => {
    void area
    entering = true
    const done = setTimeout(() => (entering = false), 300)
    return () => clearTimeout(done)
  })

  /** To an area, or home with null. */
  function go(to: Area | null) {
    choosing = null
    openDeck = null
    editingDeck = false
    stylingDeck = false
    settingsPage = null
    chronicle.leave()
    area = to ?? (tabs ? 'battlefield' : null)
  }
  /** To Settings, its first page with the "+" to join or start a group (et-28), or another of its pages. */
  function openGroups(page: SettingsPage = null) {
    go('settings')
    settingsPage = page
  }
  $effect(() => {
    if (openDeck === null) chronicle.deckClosed()
  })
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

  // The window for a new game: the types of game are orbs round the device, read from the list of modes.
  let home = $state<Home>()
  let windowHeight = $state(0)
  const typeOrbs = $derived.by(() => {
    const setup = startSetup.current
    const count = setup?.seats.length ?? 4
    return GAME_TYPES.map(type => ({
      id: type,
      label: MODES[type].label,
      icon: MODES[type].icon,
      line: lineFor(type, type === setup?.type ? count : countFor(type, count)),
    }))
  })
  function chooseType(type: string) {
    if (startSetup.current) startSetup.current = retype(startSetup.current, type as GameType, preferences.values)
  }
  // Enter, to the table: the chosen orb goes into the device's core, and the start screen opens out of the core (`opening`). Nothing takes
  // taps until it is open (`committing`), so no tap meanwhile is undone by its end.
  let battlefield: HTMLElement
  let committing = $state(false)
  let opening = $state(false)
  async function toTable() {
    if (committing) return
    committing = true
    const core = await home?.sendIn()
    if (core && !preferences.reducedMotion) {
      opening = true
      await tick()
      const box = battlefield.getBoundingClientRect()
      const [x, y] = [core.x + core.width / 2 - box.x, core.y + core.height / 2 - box.y]
      const [from, to] = [core.width / 2, Math.hypot(innerWidth, innerHeight)].map(r => `circle(${r}px at ${x}px ${y}px)`)
      await battlefield.animate([{ clipPath: from }, { clipPath: to }], { duration: 560, easing: settle(2) }).finished.catch(() => {})
      opening = false
    }
    go('battlefield')
    committing = false
  }
  // Switched to the tab bar while at home: Battlefield is home now.
  $effect(() => {
    if (tabs && area === null && choosing === null) area = 'battlefield'
  })

  // A link from a group's QR code: joining, with the key, or the group's page if the phone has it; after a new start for another group, Settings
  // (join-link.ts). In a tab that already shows the app such a link only changes the address after the #, so the app listens for that too.
  let joinLinks = $state(0)
  const openedByLink = location.hash.startsWith('#join=')
  const followJoinLink = () =>
    void openedToJoin().then(link => {
      if (!link) return
      openGroups(link === 'settings' ? null : link)
      joinLinks++
    })
  followJoinLink()
  addEventListener('hashchange', followJoinLink)

  // Android's back button. Home is the atlas device (with the tab bar, the Battlefield tab), and a running game, whose end is a screen above
  // the table. From the start table back goes to the window for a new game, and from there home. A deck's style goes back to its form, the
  // form to the deck's page or the list, a deck's page to the list or to Chronicle if it was opened there. A page in Chronicle goes to the one
  // below it, the last to the first screen or the deck's page it was opened from. In Settings one level down: the modes to Battlefield.
  let exitHint = $state(false)
  const backButton = guardBack({
    atHome: () => (game.running ? !game.ending : choosing === null && area === (tabs ? 'battlefield' : null)),
    goBack: () => {
      if (game.ending) game.backToGame()
      else if (choosing) closeWindow()
      else if (area === 'atlas' && stylingDeck) stylingDeck = false
      else if (area === 'atlas' && editingDeck) editingDeck = false
      else if (area === 'atlas' && openDeck !== null) openDeck = null
      else if (area === 'chronicle' && chronicle.back()) return
      else if (area === 'settings' && settingsPage) settingsPage = pageBelow(settingsPage)
      else if (area === 'battlefield' && !tabs && startSetup.current) chooseGame('home')
      else go(null)
    },
    showExitHint: shown => (exitHint = shown),
  })
  onDestroy(backButton.stop)

  // Screens above home, each one press of back; outside Chrome the history keeps an entry for each.
  const levels = $derived(screenLevels({ game, tabs, startTable: startSetup.current !== null, committing, choosing, area, chronicle, openDeck,
    editingDeck, stylingDeck, settingsPage, pageBelow }))
  $effect(() => backButton.follow(levels))

  /** The way back at the bottom, outside a game: over an area, or under the window for a new game. */
  const wayBack = $derived(choosing !== null || (!tabs && area !== null))

  // Read by the stylesheets, which have no other way to know the settings. With the way back, the areas keep room for it at their end.
  $effect(() => {
    document.documentElement.toggleAttribute('data-reduce-motion', preferences.reducedMotion)
    document.documentElement.toggleAttribute('data-amoled', amoledMode(preferences.values))
    document.documentElement.toggleAttribute('data-way-back', !tabs && !game.running)
  })

  // Whether the phone has an OLED screen, asked once at first start: not during a game or when a QR code's link opened it (then next time).
  const askOled = $derived(preferences.values.oled === null && !game.running && !openedByLink && joinLinks === 0)
</script>

<main
  inert={committing}
  class="fixed inset-0 flex flex-col overflow-hidden bg-bg"
  style="padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)"
>
  <!-- Moving between areas is a quick plain fade, with the atlas device; none with the tab bar or with reduce motion. -->
  <div class="relative min-h-0 flex-1" class:fade={!tabs}>
    {#if area === null}
      <Home
        bind:this={home}
        choosing={choosing !== null}
        seats={choosing && startSetup.current ? startSetup.current.seats.length : 0}
        groupName={homeLines.groupName}
        onGroups={homeLines.several && !game.running ? () => go('settings') : null}
        lastGame={homeLines.lastGame}
        onLastGame={game => (go('chronicle'), showGames(), (chronicle.pages = [{ game }]))}
        onGo={go}
        onCore={openBattlefield}
        types={typeOrbs}
        chosen={startSetup.current?.type ?? null}
        onType={chooseType}
        onCommit={toTable}
        windowRoom={windowHeight + 58}
      />
    {/if}
    <!-- Only hidden, so that a half-filled start screen survives a look at another area. While it opens out of the device's core it lies
         over home and the window. -->
    <div class="area" class:opening hidden={area !== 'battlefield' && !opening} bind:this={battlefield}>
      <Battlefield
        {game}
        prefs={preferences.values}
        table={startSetup}
        onOpenSettings={() => openGroups()}
        onChooseGame={() => chooseGame('table')}
      />
    </div>
    {#if area === 'atlas'}
      <div class="area" class:entering><Atlas bind:openDeck bind:editing={editingDeck} bind:styling={stylingDeck} prefs={preferences.values} onPrefs={change => preferences.set(change)} onOpenSettings={() => openGroups()}
        onChronicle={(deck, game) => { if (!game) showDeckGames(deck); chronicle.openFromDeck(deck, game) }} /></div>
    {:else if area === 'chronicle'}
      <div class="area" class:entering><Chronicle bind:pages={chronicle.pages} onBack={() => chronicle.back()} onDeck={id => chronicle.openDeck(id)} prefs={preferences.values} onPrefs={change => preferences.set(change)} onOpenSettings={() => openGroups()} onStartGame={() => go('battlefield')} /></div>
    {:else if area === 'settings'}
      <div class="area">
        {#key joinLinks}
          <Settings
            bind:page={settingsPage}
            {nearby}
            prefs={preferences.values}
            onChange={change => preferences.set(change)}
            gameRunning={game.running}
            onAddDecks={() => (go('atlas'), (editingDeck = true))}
          />
        {/key}
      </div>
    {/if}
  </div>

  {#if !game.running}
    <UpdateBar aboveWayBack={wayBack} />
    <!-- The way back is also the window's Back. -->
    {#if wayBack}
      <WayBack
        area={choosing ? null : area}
        label={choosing === 'table' || (choosing && tabs) ? 'Back to the start screen' : 'Back to the atlas'}
        halo={!choosing}
        onGo={to => (to === null && choosing ? closeWindow() : go(to))}
      />
    {:else if tabs}
      <TabBar current={area} onSelect={go} />
    {/if}
  {/if}

  {#if choosing && startSetup.current}
    <NewGame
      bind:height={windowHeight}
      setup={startSetup.current}
      prefs={preferences.values}
      onSetup={next => (startSetup.current = next)}
      onPrefs={change => preferences.set(change)}
      onTable={toTable}
    />
  {/if}

  {#if askOled}
    <OledQuestion onAnswer={oled => preferences.set({ oled })} />
  {/if}

  {#if exitHint}
    <ExitHint inGame={game.running} />
  {/if}
</main>

<style>
  .area {
    height: 100%;
  }
  .area.opening {
    position: absolute;
    inset: 0;
    z-index: 55;
    background: var(--color-bg);
  }
  .fade .area {
    animation: area-in 0.14s;
  }
  /* A page that comes with its area fades in with it only (it flickered, Norman, fb-7); 0 s, as none would replay it 300 ms later. */
  .entering :global(.deck-page),
  .entering :global(.chronicle-page) {
    animation-duration: 0s;
  }
  @keyframes area-in {
    from {
      opacity: 0;
    }
  }
</style>
