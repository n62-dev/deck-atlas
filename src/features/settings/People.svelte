<script lang="ts">
  import Fold from '../../ui/Fold.svelte'
  import type { People } from '../../db/people'
  import { dayOf } from '../../ui/when'

  /**
   * Who is in the group, for everyone (docs/members-design.md sections 1 and 8): people by name, once each, online or not; a server as a green dot, never a person; the devices
   * taken off the list in a fold. `online` are the ids of the devices on the line now; this phone's person is always online.
   */
  const { view, online }: { view: People; online: string[] } = $props()

  const on = (person: People['people'][number]) => person.me || person.phones.some(id => online.includes(id))
</script>

{#each view.servers as server (server.id)}
  <div class="serverline">
    <span class="dot" class:on={online.includes(server.id)}></span>
    <span><b>{server.label}</b> {online.includes(server.id) ? 'is online, a server that keeps the data in sync' : 'is a server, not online'}</span>
  </div>
{/each}

<h2 class="kit-head">People</h2>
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

{#if view.removed.length}
  <Fold label="Removed" count={view.removed.length}>
    {#each view.removed as device (device.id)}
      <p class="gone">{device.name}, removed {dayOf(new Date(device.at))}</p>
    {/each}
  </Fold>
{/if}

<style>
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
