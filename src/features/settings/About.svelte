<script module lang="ts">
  /** The commit the app was built from (vite.config.ts), so Norman can tell which version a phone runs. */
  declare const __BUILD__: string
</script>

<script lang="ts">
  import licence from '../../../LICENSE?raw'
</script>

<p class="mt-4!">Build <b class="text-white select-text">{__BUILD__}</b></p>

<h2>Credits</h2>
<p>
  Started from
  <a class="text-accent underline" href="https://github.com/slicedearth/forty-life" target="_blank" rel="noreferrer">forty-life</a>
  by slicedearth. Card data and art:
  <a class="text-accent underline" href="https://scryfall.com" target="_blank" rel="noreferrer">Scryfall</a>. QR codes:
  <a class="text-accent underline" href="https://github.com/paulmillr/qr" target="_blank" rel="noreferrer">qr</a> by Paul Miller.
</p>
<!-- Wizards' required wording, unchanged (docs/fan-content.md). -->
<p class="mt-4!">
  Deck Atlas is unofficial Fan Content permitted under the
  <a class="tap-area text-accent underline" href="https://company.wizards.com/en/legal/fancontentpolicy" target="_blank" rel="noreferrer">Fan Content Policy</a>.
  Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.
</p>

<details class="mt-7">
  <summary class="tap-area cursor-pointer font-semibold text-white">Licence</summary>
  <p class="text-xs! leading-5! whitespace-pre-line">{licence}</p>
</details>
