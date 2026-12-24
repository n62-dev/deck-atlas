<script module lang="ts">
  /**
   * Settings' pages above its first page, null; there the groups are listed, then the topics. `join` and `start` are joining or starting a
   * group, from the "+" (et-28), `group` the open group's page (et-26), `scan-in` "Scan in with the admin" from it; the list of modes and Planechase lie above Battlefield, `whats-new` above About.
   */
  export type SettingsPage = 'join' | 'start' | 'group' | 'scan-in' | 'admin' | 'battlefield' | 'game-types' | 'planechase' | 'display' | 'about' | 'whats-new' | null

  /** The page one level back, where Back goes. */
  export const pageBelow = (page: SettingsPage): SettingsPage => (page === 'game-types' || page === 'planechase' ? 'battlefield' : page === 'admin' || page === 'scan-in' ? 'group' : page === 'whats-new' ? 'about' : null)

  const TOPICS = [
    { page: 'battlefield', label: 'Battlefield' },
    { page: 'display', label: 'Display' },
    { page: 'about', label: 'About' },
  ] as const
</script>

<script lang="ts">
  import { onDestroy } from 'svelte'
  import Message from '../../ui/Message.svelte'
  import type { Preferences } from '../../core/preferences'
  import About from './About.svelte'
  import BattlefieldSettings from './BattlefieldSettings.svelte'
  import DisplaySettings from './DisplaySettings.svelte'
  import GameTypes from './GameTypes.svelte'
  import Group from './Group.svelte'
  import Groups from './Groups.svelte'
  import AddGroup from './AddGroup.svelte'
  import AdminPanel from './AdminPanel.svelte'
  import JoinGroup from './JoinGroup.svelte'
  import StartGroup from './StartGroup.svelte'
  import NewsPage from './NewsPage.svelte'
  import Page from './Page.svelte'
  import PageRow from './PageRow.svelte'
  import PlanechaseSettings from './PlanechaseSettings.svelte'
  import { addedText } from './added'
  import type { Nearby } from './nearby'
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

  /** The group whose page "Scan in with the admin" was opened from. */
  let scanInGroup = $state<string>()
  const back = () => (page = pageBelow(page))
  /** "Tobin was added" and the like: a toast for a moment, above the way back, then gone; nothing stays on a page. */
  let toast: Message
  const say = (text: string) => toast.show(text)
  // Devices that came onto the list while this phone looked, said once.
  $effect(() => {
    if (!nearby.added?.length) return
    say(addedText(nearby.added))
    nearby.added = []
  })
  // "… is ready" stays until Settings is left.
  onDestroy(() => {
    forgetStarted()
    if (nearby.added) nearby.added = []
  })
</script>

<!-- Each page starts at its top and runs under the way back, keeping its room at its end, so scrolled to the end nothing lies under the orb (et-26); see settings.css. -->
{#key page}
  <div class="settings-scroller overflow-y-auto">
    <div class="settings" class:inner-page={page !== null}>
      {#if page === null}
        <div class="head">
          <h1>Settings</h1>
          {#if !gameRunning}
            <AddGroup onJoin={() => (page = 'join')} onStart={() => (page = 'start')} />
          {/if}
        </div>
        <Groups {nearby} {gameRunning} onOpen={() => (page = 'group')} />
        <ul aria-label="Topics" class="topics">
          {#each TOPICS as topic (topic.page)}
            <PageRow label={topic.label} onOpen={() => (page = topic.page)} />
          {/each}
        </ul>
      {:else if page === 'join'}
        <Page title="Join a group" onBack={back}>
          <JoinGroup {gameRunning} />
        </Page>
      {:else if page === 'start'}
        <Page title="Start a new group" onBack={back}>
          <StartGroup />
        </Page>
      {:else if page === 'group'}
        <Group {nearby} {gameRunning} {onAddDecks} onToast={say} onBack={back} onLeft={back} onAdmin={() => (page = 'admin')} onScanIn={id => ((scanInGroup = id), (page = 'scan-in'))} />
      {:else if page === 'scan-in'}
        <Page title="Scan in with the admin" onBack={back}>
          <JoinGroup group={scanInGroup} {gameRunning} />
        </Page>
      {:else if page === 'admin'}
        <AdminPanel onBack={back} onToast={say} />
      {:else if page === 'battlefield'}
        <Page title="Battlefield" onBack={back}>
          <BattlefieldSettings {prefs} {onChange} onOpenTypes={() => (page = 'game-types')} onOpenPlanechase={() => (page = 'planechase')} />
        </Page>
      {:else if page === 'game-types'}
        <Page title="Type of game" onBack={back}>
          <GameTypes value={prefs.gameType} onPick={gameType => (onChange({ gameType }), back())} />
        </Page>
      {:else if page === 'planechase'}
        <Page title="Planechase" onBack={back}>
          <PlanechaseSettings {prefs} {onChange} />
        </Page>
      {:else if page === 'display'}
        <Page title="Display" onBack={back}>
          <DisplaySettings {prefs} {onChange} />
        </Page>
      {:else if page === 'whats-new'}
        <Page title="What’s new" onBack={back}>
          <NewsPage />
        </Page>
      {:else}
        <Page title="About" onBack={back}>
          <About onNews={() => (page = 'whats-new')} />
        </Page>
      {/if}
    </div>
  </div>
{/key}
<Message fixed bind:this={toast} />
