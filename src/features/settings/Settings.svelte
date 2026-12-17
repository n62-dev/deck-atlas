<script module lang="ts">
  /** Settings' pages above its list of topics; null is the list. The group's page lies above Groups, the list of modes above Battlefield. */
  export type SettingsPage = 'groups' | 'group' | 'battlefield' | 'game-types' | 'display' | 'about' | null

  /** The page one level back, where Back goes. */
  export const pageBelow = (page: SettingsPage): SettingsPage => (page === 'group' ? 'groups' : page === 'game-types' ? 'battlefield' : null)

  const TOPICS = [
    { page: 'groups', label: 'Groups' },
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
  import Page from './Page.svelte'
  import PageRow from './PageRow.svelte'
  import type { Nearby } from './SameWifi.svelte'

  /** A list of topics, each opening its own page, as on a phone's own settings (Norman, et-19). `page` is the open one. */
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

<!-- Each page starts at its top. -->
{#key page}
  <div class="h-full overflow-y-auto" style:scroll-padding-bottom="var(--way-room)">
    <div class="settings mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-8" style:padding-bottom="max(1.5rem, var(--way-room))">
      {#if page === null}
        <h1 class="mb-3 text-3xl font-bold text-white">Settings</h1>
        <ul aria-label="Topics">
          {#each TOPICS as topic (topic.page)}
            <PageRow label={topic.label} onOpen={() => (page = topic.page)} />
          {/each}
        </ul>
      {:else if page === 'groups'}
        <Page title="Groups" below="Settings" onBack={back}>
          <Groups onOpen={() => (page = 'group')} onStarted={() => ((started = true), (page = 'group'))} />
        </Page>
      {:else if page === 'group'}
        <Group {nearby} {gameRunning} {started} {onAddDecks} onBack={back} onLeft={() => (page = 'groups')} />
      {:else if page === 'battlefield'}
        <Page title="Battlefield" below="Settings" onBack={back}>
          <BattlefieldSettings {prefs} {onChange} onOpenTypes={() => (page = 'game-types')} />
        </Page>
      {:else if page === 'game-types'}
        <Page title="Type of game" below="Battlefield" onBack={back}>
          <GameTypes value={prefs.gameType} onPick={gameType => (onChange({ gameType }), back())} />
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

<style>
  /*
   * One look for all of Settings' pages (et-20). The title, then 0.75rem to what follows. A section (h2) has 2rem above it, a part of one
   * (h3) 1.5rem; a hint line sits right under what it explains, in one size and colour; buttons are one style and height, side by side in
   * `.settings-actions` 0.75rem below; rows ("›", switches, chips) are one height with a line under each. Dialogs bring their own look.
   */
  .settings {
    --settings-hint: rgb(255 255 255 / 0.7);
    --settings-line: rgb(255 255 255 / 0.08);
  }

  .settings > :global(h2) {
    margin-top: 2rem;
    font-size: 1.125rem;
    line-height: 1.75rem;
    font-weight: 600;
    color: white;
    overflow-wrap: anywhere;
  }

  .settings > :global(h3) {
    margin-top: 1.5rem;
  }

  /* The first part right under its section's heading. */
  .settings > :global(h2 + h3) {
    margin-top: 0.5rem;
  }

  /* The "?" is 48 px high, half of it above the heading's line, so the heading's words stand where an h3's do. */
  .settings > :global(.settings-head) {
    margin-top: 0.75rem;
  }

  .settings :global(h3) {
    font-size: 1rem;
    line-height: 1.5rem;
    font-weight: 600;
    color: white;
  }

  /* A heading with the "?" beside it. */
  .settings :global(.settings-head) {
    display: flex;
    align-items: center;
  }

  .settings :global(.settings-row) {
    min-height: 3rem;
    border-bottom: 1px solid var(--settings-line);
    font-size: 1rem;
    color: white;
  }

  .settings > :global(p),
  .settings :global(.settings-form p) {
    margin-top: 0.25rem;
    font-size: 0.875rem;
    line-height: 1.5rem;
    color: var(--settings-hint);
  }

  .settings :global(.settings-actions) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }

  .settings > :global(.settings-button) {
    margin-top: 0.75rem;
  }

  .settings :global(.settings-form) {
    margin-top: 0.75rem;
  }

  .settings :global(.settings-form label) {
    font-size: 0.875rem;
    font-weight: 600;
    color: white;
  }

  .settings :global(.settings-form div) {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.5rem;
  }

  .settings :global(.settings-form input) {
    min-width: 0;
    flex: 1;
    min-height: 2.75rem;
    padding: 0 0.75rem;
    border: 1px solid rgb(255 255 255 / 0.15);
    border-radius: 0.5rem;
    background: var(--color-surface);
    color: white;
    /* Below 16 pixels iPhones zoom in on the field. */
    font-size: 1rem;
  }

  .settings :global(.settings-button) {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    padding: 0 1rem;
    border: 1px solid rgb(255 255 255 / 0.15);
    border-radius: 0.5rem;
    background: none;
    font-size: 0.875rem;
    font-weight: 600;
    color: white;
  }

  .settings :global(.settings-button:disabled) {
    opacity: 0.4;
  }

  .settings > :global(.settings-message),
  .settings > :global(.settings-problem),
  .settings :global(.settings-form .settings-problem) {
    margin-top: 0.5rem;
    color: var(--color-accent);
  }

  .settings > :global(.settings-problem),
  .settings :global(.settings-form .settings-problem) {
    color: var(--color-accent-2);
  }
</style>
