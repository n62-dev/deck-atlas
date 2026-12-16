<script lang="ts">
  interface Props {
    label: string
    checked: boolean
    onChange: (checked: boolean) => void
  }

  const { label, checked, onChange }: Props = $props()
</script>

<button type="button" role="switch" aria-checked={checked} class="switch" onclick={() => onChange(!checked)}>
  <span>{label}</span>
  <i aria-hidden="true"></i>
</button>

<style>
  .switch {
    display: flex;
    width: 100%;
    min-height: 3rem;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    border: 0;
    border-bottom: 1px solid rgb(255 255 255 / 0.08);
    background: none;
    color: white;
    font-size: 0.875rem;
    text-align: left;
  }

  i {
    position: relative;
    flex: none;
    width: 2.5rem;
    height: 1.5rem;
    border-radius: 999px;
    background: rgb(255 255 255 / 0.2);
    transition: background 0.15s;
  }

  i::after {
    content: '';
    position: absolute;
    top: 0.25rem;
    left: 0.25rem;
    width: 1rem;
    height: 1rem;
    border-radius: 50%;
    background: white;
    transition: translate 0.15s;
  }

  [aria-checked='true'] i {
    background: var(--color-accent);
  }

  [aria-checked='true'] i::after {
    translate: 1rem 0;
    background: black;
  }
</style>
