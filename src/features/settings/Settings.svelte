<script module lang="ts">
  /**
   * Settings' pages above its first page, null; there the group is listed, then the topics. `groups` is joining or starting a group, `group`
   * the group's page (et-26); the list of modes and Planechase lie above Battlefield.
   */
  export type SettingsPage = 'groups' | 'group' | 'battlefield' | 'game-types' | 'planechase' | 'display' | 'about' | null

  /** The page one level back, where Back goes. */
  export const pageBelow = (page: SettingsPage): SettingsPage => (page === 'game-types' || page === 'planechase' ? 'battlefield' : null)

  const TOPICS = [
    { page: 'battlefield', label: 'Battlefield' },
    { page: 'display', label: 'Display' },
    { page: 'about', label: 'About' },
  ] as const
</script>

<script lang="ts">
  import type { Preferences } from '../../core/preferences'
  import About from './About.svelte'
  import BattlefieldSettings from './BattlefieldSettings.svelte'
  import DisplaySettings from './DisplaySettings.svelte'
  import GameTypes from './GameTypes.svelte'
  import Group from './Group.svelte'
  import Groups from './Groups.svelte'
  import JoinOrStart from './JoinOrStart.svelte'
  import Page from './Page.svelte'
  import PageRow from './PageRow.svelte'
  import PlanechaseSettings from './PlanechaseSettings.svelte'
  import type { Nearby } from './LocalNetwork.svelte'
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

  /** The group has just started on this phone: on its page, what to do next comes first. */
  let started = $state(false)
  const back = () => (page = pageBelow(page))
</script>

<!-- Each page starts at its top. It ends above the way back, so nothing on it ever lies under the orb (et-26). -->
{#key page}
  <div class="settings-scroller overflow-y-auto">
    <div class="settings mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
      {#if page === null}
        <h1 class="mb-3 text-3xl font-bold text-white">Settings</h1>
        <Groups {nearby} onOpen={() => (page = 'group')} onJoin={() => (page = 'groups')} />
        <ul aria-label="Topics" class="topics">
          {#each TOPICS as topic (topic.page)}
            <PageRow label={topic.label} onOpen={() => (page = topic.page)} />
          {/each}
        </ul>
      {:else if page === 'groups'}
        <Page title="Join or start a group" below="Settings" onBack={back}>
          <JoinOrStart onStarted={() => ((started = true), (page = 'group'))} onJoined={() => (page = 'group')} />
        </Page>
      {:else if page === 'group'}
        <Group {nearby} {gameRunning} {started} {onAddDecks} onBack={back} onLeft={() => (page = 'groups')} />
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
