<script lang="ts">
  import type { Preferences } from '../../core/preferences'
  import Choice from './Choice.svelte'
  import Switch from './Switch.svelte'

  /** Display's page: how the app looks on this phone. */
  interface Props {
    prefs: Preferences
    onChange: (change: Partial<Preferences>) => void
  }

  const { prefs, onChange }: Props = $props()
</script>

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
