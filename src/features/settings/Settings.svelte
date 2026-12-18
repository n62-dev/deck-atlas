<script module lang="ts">
  /**
   * Settings' pages above its first page, null; there the groups are listed, then the topics. `join` and `start` are joining or starting a
   * group, from the "+" (et-28), `group` the open group's page (et-26); the list of modes and Planechase lie above Battlefield.
   */
  export type SettingsPage = 'join' | 'start' | 'group' | 'battlefield' | 'game-types' | 'planechase' | 'display' | 'about' | null

  /** The page one level back, where Back goes. */
  export const pageBelow = (page: SettingsPage): SettingsPage => (page === 'game-types' || page === 'planechase' ? 'battlefield' : null)

  const TOPICS = [
    { page: 'battlefield', label: 'Battlefield' },
    { page: 'display', label: 'Display' },
    { page: 'about', label: 'About' },
  ] as const
</script>

<script lang="ts">
  import { onDestroy } from 'svelte'
  import type { Preferences } from '../../core/preferences'
  import About from './About.svelte'
  import BattlefieldSettings from './BattlefieldSettings.svelte'
  import DisplaySettings from './DisplaySettings.svelte'
  import GameTypes from './GameTypes.svelte'
  import Group from './Group.svelte'
  import Groups from './Groups.svelte'
  import AddGroup from './AddGroup.svelte'
  import JoinGroup from './JoinGroup.svelte'
  import StartGroup from './StartGroup.svelte'
  import Page from './Page.svelte'
  import PageRow from './PageRow.svelte'
  import PlanechaseSettings from './PlanechaseSettings.svelte'
  import type { Nearby } from './LocalNetwork.svelte'
  import { forgetStarted } from './next-start'
  import './settings.css'

  /**
   * The group (Norman, et-26), then a list of topics, each opening its own page, as on a phone's own settings (et-19). `page` is the open
   * one.
   */
  interface Props {
    page?: SettingsPage
    nearby: Nearby
    prefs: Preferences
    onChange: (change: Partial<Preferences>) => void
    gameRunning: boolean
    /** To Atlas's form for a new deck, right after starting a group. */
    onAddDecks: () => void
  }

  let { page = $bindable(null), nearby, prefs, onChange, gameRunning, onAddDecks }: Props = $props()

  const back = () => (page = pageBelow(page))
  // "… is ready" stays until Settings is left.
  onDestroy(forgetStarted)
</script>

<!-- Each page starts at its top. It ends above the way back, so nothing on it ever lies under the orb (et-26); sideways see settings.css. -->
{#key page}
  <div class="settings-scroller overflow-y-auto">
    <div class="settings mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
      {#if page === null}
        <div class="head">
          <h1 class="text-3xl font-bold text-white">Settings</h1>
          {#if !gameRunning}
            <AddGroup onType={() => (page = 'join')} onStart={() => (page = 'start')} onJoined={() => (page = 'group')} />
          {/if}
        </div>
        <Groups {nearby} {gameRunning} onOpen={() => (page = 'group')} />
        <ul aria-label="Topics" class="topics">
          {#each TOPICS as topic (topic.page)}
            <PageRow label={topic.label} onOpen={() => (page = topic.page)} />
          {/each}
        </ul>
      {:else if page === 'join'}
        <Page title="Join a group" below="Settings" onBack={back}>
          <JoinGroup onJoined={() => (page = 'group')} />
        </Page>
      {:else if page === 'start'}
        <Page title="Start a new group" below="Settings" onBack={back}>
          <StartGroup onStarted={() => (page = 'group')} />
        </Page>
      {:else if page === 'group'}
        <Group {nearby} {gameRunning} {onAddDecks} onBack={back} onLeft={back} />
      {:else if page === 'battlefield'}
        <Page title="Battlefield" below="Settings" onBack={back}>
          <BattlefieldSettings {prefs} {onChange} onOpenTypes={() => (page = 'game-types')} onOpenPlanechase={() => (page = 'planechase')} />
        </Page>
      {:else if page === 'game-types'}
        <Page title="Type of game" below="Battlefield" onBack={back}>
          <GameTypes value={prefs.gameType} onPick={gameType => (onChange({ gameType }), back())} />
        </Page>
      {:else if page === 'planechase'}
        <Page title="Planechase" below="Battlefield" onBack={back}>
          <PlanechaseSettings {prefs} {onChange} />
        </Page>
      {:else if page === 'display'}
        <Page title="Display" below="Settings" onBack={back}>
          <DisplaySettings {prefs} {onChange} />
        </Page>
      {:else}
        <Page title="About" below="Settings" onBack={back}>
          <About />
        </Page>
      {/if}
    </div>
  </div>
{/key}
