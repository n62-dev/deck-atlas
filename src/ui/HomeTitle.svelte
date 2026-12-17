<script lang="ts">
  /** The top of home, as in mockups/3-atlas.html: "Deck Atlas", and the group's name under it once there is one. */
  const { groupName }: { groupName: string | null } = $props()
</script>

<h1>Deck Atlas</h1>
{#if groupName}<p>{groupName}</p>{/if}

<style>
  h1 {
    margin: 0;
    font-size: 22px;
    font-weight: 700;
    text-align: center;
  }
  p {
    margin: 2px 0 0;
    font-size: 14px;
    color: var(--soft);
    text-align: center;
    overflow-wrap: anywhere;
  }
</style>
