<script lang="ts">
  const { title, message }: { title: string; message: string } = $props()
</script>

<div class="flex h-full flex-col items-center justify-center px-6 text-center">
  <h1 class="text-3xl font-bold text-white">{title}</h1>
  <p class="mt-2 text-sm text-white/55">{message}</p>
</div>
