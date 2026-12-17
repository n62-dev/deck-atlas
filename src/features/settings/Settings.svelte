<script lang="ts">
  import licence from '../../../LICENSE?raw'
  import type { Preferences } from '../../core/preferences'
  import BattlefieldSettings from './BattlefieldSettings.svelte'
  import Choice from './Choice.svelte'
  import Help from '../../ui/Help.svelte'
  import Group from './Group.svelte'
  import type { Nearby } from './SameWifi.svelte'
  import Switch from './Switch.svelte'

  interface Props {
    nearby: Nearby
    prefs: Preferences
    onChange: (change: Partial<Preferences>) => void
    gameRunning: boolean
    /** To Atlas's form for a new deck, right after starting a group. */
    onAddDecks: () => void
  }

  const { nearby, prefs, onChange, gameRunning, onAddDecks }: Props = $props()
</script>

<div class="h-full overflow-y-auto" style:scroll-padding-bottom="var(--way-room)">
  <div class="settings mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-8" style:padding-bottom="max(1.5rem, var(--way-room))">
    <h1 class="text-3xl font-bold text-white">Settings</h1>

    <Group {nearby} {gameRunning} {onAddDecks} />

    <BattlefieldSettings {prefs} {onChange} />

    <div class="settings-head">
      <h2>Display</h2>
      <Help label="About Display">
        <p>OLED screen: the game table turns black and its numbers drift, so nothing burns in.</p>
        <p>Commander art: the commander's picture from Scryfall on each tile; its artist is in the player's window.</p>
      </Help>
    </div>
    <Choice
      label="Home screen"
      options={[
        { value: 'atlas', label: 'Atlas' },
        { value: 'tabs', label: 'Bar with 4 tabs' },
      ]}
      value={prefs.home}
      onChange={home => onChange({ home })}
    />
    <Choice
      label="OLED screen"
      options={[
        { value: 'yes', label: 'Yes' },
        { value: 'no', label: 'No' },
      ]}
      value={prefs.oled === false ? 'no' : 'yes'}
      onChange={answer => onChange({ oled: answer === 'yes' })}
    />
    <Switch label="Commander art" checked={prefs.commanderArt} onChange={commanderArt => onChange({ commanderArt })} />
    <p>Not with an OLED screen: a still picture would burn in.</p>
    <Switch label="Reduce motion" checked={prefs.reduceMotion} onChange={reduceMotion => onChange({ reduceMotion })} />

    <h2>Credits</h2>
    <p>
      Started from
      <a class="text-accent underline" href="https://github.com/slicedearth/forty-life" target="_blank" rel="noreferrer">forty-life</a>
      by slicedearth. Card data and art:
      <a class="text-accent underline" href="https://scryfall.com" target="_blank" rel="noreferrer">Scryfall</a>. QR codes:
      <a class="text-accent underline" href="https://github.com/paulmillr/qr" target="_blank" rel="noreferrer">qr</a> by Paul Miller.
    </p>
    <!-- Wizards' required wording, unchanged (docs/fan-content.md). -->
    <h3 class="mt-4 text-sm font-semibold text-white">About</h3>
    <p>
      Deck Atlas is unofficial Fan Content permitted under the
      <a class="tap-area text-accent underline" href="https://company.wizards.com/en/legal/fancontentpolicy" target="_blank" rel="noreferrer">Fan Content Policy</a>.
      Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
    </p>

    <details class="mt-7">
      <summary class="tap-area cursor-pointer font-semibold text-white">Licence</summary>
      <p class="text-xs! leading-5! whitespace-pre-line">{licence}</p>
    </details>
  </div>
</div>

<style>
  /* Shared by the parts of this screen. Dialogs opened from it bring their own look. */
  .settings > :global(h2),
  .settings :global(.settings-head h2) {
    margin-top: 1.75rem;
    font-weight: 600;
    color: white;
  }

  /* A heading with the "?" beside it. */
  .settings :global(.settings-head) {
    display: flex;
    align-items: center;
    margin-top: 0.75rem;
    margin-bottom: -0.5rem;
  }

  .settings :global(.settings-head h2) {
    margin-top: 0;
  }

  .settings > :global(p),
  .settings :global(.settings-form p) {
    margin-top: 0.375rem;
    font-size: 0.875rem;
    line-height: 1.5rem;
    color: rgb(255 255 255 / 0.7);
  }

  .settings :global(.settings-form) {
    margin-top: 1.25rem;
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
    min-height: 2.75rem;
    padding: 0 1rem;
    border: 1px solid rgb(255 255 255 / 0.15);
    border-radius: 0.5rem;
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
    margin-top: 0.75rem;
    color: var(--color-accent);
  }

  .settings > :global(.settings-problem),
  .settings :global(.settings-form .settings-problem) {
    color: var(--color-accent-2);
  }
</style>
