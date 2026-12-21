<script lang="ts">
  import { Plus } from '@lucide/svelte'
  import Fold from '../../ui/Fold.svelte'
  import Help from '../../ui/Help.svelte'
  import NearbyNote from './NearbyNote.svelte'
  import type { Nearby } from './nearby'
  import type { People } from '../../db/people'
  import { dayOf } from '../../ui/when'

  /**
   * Who is in the group, for everyone (docs/members-design.md sections 1 and 8): people by name, once each, online or not; a server as a green dot, never a person; the devices
   * taken off the list in a fold, for the admin only (`admin`). `nearby.online` are the ids of the devices on the line now; this phone's person is always online. A "?" beside the heading says how sharing works; under the list a quiet line only when something is off (`NearbyNote.svelte`). With `onAdd` (the admin) a "+" at the end of the heading opens "Add a device".
   */
  const { view, nearby, admin, onAdd }: { view: People; nearby: Nearby; admin: boolean; onAdd?: () => void } = $props()
  const online = $derived(nearby.online ?? [])

  const on = (person: People['people'][number]) => person.me || person.phones.some(id => online.includes(id))
</script>

{#each view.servers as server (server.id)}
  <div class="serverline">
    <span class="dot" class:on={online.includes(server.id)}></span>
    <span><b>{server.label}</b> {online.includes(server.id) ? 'is online, a server that keeps the data in sync' : 'is a server, not online'}</span>
  </div>
{/each}

<div class="head">
  <div class="title">
    <h2 class="kit-head">People</h2>
    <Help label="About sharing">
      <p>Green: online now. Phones that are online share by themselves.</p>
      <p>On Wi-Fi, also different ones. Not on mobile data: send a file.</p>
      <p>Hotspot: turn on the hotspot and mobile data first, then open the app.</p>
      <p>Not syncing: close the app and the browser fully, then open again.</p>
      <p>Only the open group shares.</p>
    </Help>
  </div>
  {#if onAdd}<button type="button" class="kit-icon" aria-label="Add a device" onclick={onAdd}><Plus aria-hidden="true" /></button>{/if}
</div>
<ul aria-label="People">
  {#each view.people as person (person.id)}
    <li class="person">
      <span class="dot" class:on={on(person)}></span>
      <b>{person.name}</b>
      {#if person.admin}<span class="tag admin">admin</span>{/if}
      {#if person.me}<span class="tag">you</span>{/if}
      <span class="state">{on(person) ? 'online' : 'not online'}</span>
    </li>
  {/each}
</ul>
<NearbyNote {nearby} />

{#if admin && view.removed.length}
  <Fold label="Removed" count={view.removed.length}>
    {#each view.removed as device (device.id)}
      <p class="gone">{device.name}, removed {dayOf(new Date(device.at))}</p>
    {/each}
  </Fold>
{/if}

<style>
  /* The heading with its "+" at the end. The row is as high as the heading alone, with the heading's room (a section's, as `.settings > h2.kit-head`), and the 48 px "+" reaches 14 px above and below it, so the page is as long as without it. It reaches into the page's side padding as the top bar's icons do. */
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 1.225rem;
    margin: 2rem -10px 8px 2px;
  }

  .head h2 {
    margin: 0;
  }

  .title {
    display: flex;
    align-items: center;
  }

  /* The "?" beside the word, its tap area reaching above and below the heading's height. */
  .title :global(.help) {
    margin-block: -14px;
  }

  .head .kit-icon {
    margin-block: -14px;
  }

  @media (max-height: 700px) and (orientation: portrait) {
    .head {
      margin-top: 1.25rem;
    }
  }

  .dot {
    display: inline-block;
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #5b6068;
  }

  .dot.on {
    background: #4cc27a;
    box-shadow: 0 0 0 3px #4cc27a2e;
  }

  .person {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 3rem;
    border-bottom: 1px solid var(--settings-line);
  }

  .person b {
    font-weight: 600;
  }

  .tag {
    padding: 1px 9px;
    border-radius: 99px;
    background: var(--tile);
    font-size: 12px;
    font-weight: 600;
    color: var(--soft);
  }

  .tag.admin {
    background: #86d0ee22;
    color: var(--strong);
  }

  .state {
    margin-left: auto;
    font-size: 13px;
    color: var(--soft);
  }

  .serverline {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 0.75rem;
    padding: 0.625rem 0.75rem;
    border-radius: 14px;
    background: var(--tile);
    font-size: 0.9rem;
  }

  .gone {
    padding: 6px 8px;
    color: var(--soft);
    font-size: 14px;
  }
</style>
