<script lang="ts">
  import { amoledMode, type Preferences } from '../../core/preferences'
  import Help from '../../ui/Help.svelte'
  import Choice from './Choice.svelte'
  import Switch from './Switch.svelte'

  /**
   * Display's page: how the app looks on this phone. Burn-in protection is the stored `oled` (AMOLED mode); while it is on, art stays off
   * and its switch is greyed out, with the way to it (et-20). Also whether Atlas and Chronicle mention possible duplicates (et-30).
   */
  interface Props {
    prefs: Preferences
    onChange: (change: Partial<Preferences>) => void
  }

  const { prefs, onChange }: Props = $props()
  const protecting = $derived(amoledMode(prefs))
</script>

<Choice
  label="Home navigation"
  options={[
    { value: 'atlas', label: 'Atlas' },
    { value: 'tabs', label: 'Bar with 4 tabs' },
  ]}
  value={prefs.home}
  onChange={home => onChange({ home })}
/>
<Switch label="Burn-in protection" checked={protecting} onChange={oled => onChange({ oled })}>
  {#snippet help()}
    <Help label="About burn-in protection">
      <p>Pixels lit for long can leave a shadow on OLED screens.</p>
      <p>On: the table turns black, shows less, numbers shift slightly.</p>
    </Help>
  {/snippet}
</Switch>
<Switch
  label="Commander art"
  checked={prefs.commanderArt && !protecting}
  onChange={commanderArt => onChange({ commanderArt })}
  disabled={protecting}
  note={protecting ? 'Turn off burn-in protection to show art.' : undefined}
>
  {#snippet help()}
    <Help label="About commander art">
      <p>Each commander’s picture from Scryfall on its tile. The artist is in the player’s window.</p>
    </Help>
  {/snippet}
</Switch>
<Switch label="Reduce motion" checked={prefs.reduceMotion} onChange={reduceMotion => onChange({ reduceMotion })} />
<Switch label="Mention possible duplicates" checked={prefs.mentionDuplicates} onChange={mentionDuplicates => onChange({ mentionDuplicates })}>
  {#snippet help()}
    <Help label="About possible duplicates">
      <p>Points out players with the same name, or decks with the same commander. Merge them from their page.</p>
    </Help>
  {/snippet}
</Switch>
