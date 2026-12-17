<script lang="ts">
  import { FileText, Info, Send } from '@lucide/svelte'
  import { db } from '../../db/database'
  import { keepData } from '../../db/keep-data'
  import { everything, receive } from '../../db/receive'
  import { FileProblem, OtherGroup, pack, unpack } from '../../sync/file'
  import { groupWithId, switchTo } from './add-group'
  import { fileName, sendFile } from './send-file'
  import Help from '../../ui/Help.svelte'
  import { summaryOf } from './summary'

  /**
   * Sharing by file: a row with Send a file and Open a file, or (`openOnly`) only Open a file, where a phone that has just joined gets the
   * group's data. What opening said stays right under the button, in a box (D-1 of the move rehearsal); `button` false hides the button
   * and keeps that box, once the data has come.
   */
  interface Props {
    groupKey: string
    groupName: string | null
    /** A file of another group on this phone offers to switch to it, but not during a game. */
    gameRunning?: boolean
    openOnly?: boolean
    button?: boolean
  }

  const { groupKey, groupName, gameRunning = false, openOnly = false, button = true }: Props = $props()

  let picker: HTMLInputElement
  let message = $state('')
  let problem = $state('')
  /** The database of another group on this phone that the file belongs to. */
  let switchable = $state<string | null>(null)

  async function send() {
    message = problem = ''
    try {
      await sendFile(await pack(await everything(db), groupKey), fileName(groupName))
    } catch (error) {
      console.error(error)
      problem = 'No file made, nothing sent. Try again.'
    }
  }

  async function open() {
    const file = picker.files?.[0]
    if (!file) return
    message = problem = ''
    switchable = null
    try {
      message = summaryOf(await receive(db, await unpack(await file.text(), groupKey)))
      void keepData()
    } catch (error) {
      problem = error instanceof FileProblem ? error.message : 'Couldn’t open it. Nothing changed. Try again.'
      const other = error instanceof OtherGroup && typeof error.group === 'string' ? await groupWithId(error.group) : null
      if (other) {
        problem = `This file is from ${other.name ?? 'a new group'}. Switch to it, then open the file again.`
        switchable = other.database
      }
    }
    picker.value = '' // so the same file can be picked again
  }
</script>

{#snippet openButton()}
  <button type="button" class="tap-area settings-button" onclick={() => picker.click()}><FileText aria-hidden="true" />Open a file</button>
  <!-- The app saves .txt as text/plain (send-file.ts). Without accept, Chrome on Android first asks for the camera. -->
  <input bind:this={picker} type="file" accept=".txt,text/plain" hidden aria-label="File to open" onchange={open} />
{/snippet}

{#if openOnly}
  {#if button}
    <div class="settings-actions">{@render openButton()}</div>
  {/if}
{:else}
  <div class="settings-row settings-item">
    <span class="label">
      By file
      <Help label="About sharing by file">
        <p>The file holds everything this phone knows, and only your group can open it.</p>
        <p>Opening one adds what this phone doesn’t have yet; nothing newer is lost.</p>
        <p>It is also your backup.</p>
      </Help>
    </span>
    <button type="button" class="tap-area settings-button" onclick={send}><Send aria-hidden="true" />Send a file</button>
    {@render openButton()}
  </div>
{/if}
{#if message}
  <div role="status" class="settings-result"><Info aria-hidden="true" />{message}</div>
{/if}
{#if problem}
  <div role="alert" class="settings-result problem"><Info aria-hidden="true" />{problem}</div>
  {#if switchable && !gameRunning}
    {@const database = switchable}
    <div class="settings-actions">
      <button type="button" class="tap-area settings-button" onclick={() => switchTo(database, { page: 'group' })}>Switch</button>
    </div>
  {/if}
{/if}

<style>
  .label :global(.help) {
    margin-block: -2px;
  }
</style>
