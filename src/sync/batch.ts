/**
 * Edits that arrive close together are taken in one go: each batch costs a whole replay (members-store `rebuild`), so ten messages of a catch-up are one replay, not ten.
 * Per sender, because a forged signature has to be counted against the phone that sent it. Incremental replay is not done: an edit with an early time that arrives late
 * changes everything after it, so only a full replay is safe (docs/members-design.md section 9).
 */
export interface Batcher<T> {
  add: (sender: string, items: T[]) => void
  /** Takes what is waiting now and waits until it is done. */
  idle: () => Promise<void>
}

export function batcher<T>(take: (sender: string, items: T[]) => Promise<void>, wait: number, most = 1000): Batcher<T> {
  const waiting = new Map<string, T[]>()
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<void> = Promise.resolve()
  let count = 0

  const flush = () => {
    clearTimeout(timer)
    timer = undefined
    const batch = [...waiting]
    waiting.clear()
    count = 0
    running = running.then(async () => {
      for (const [sender, items] of batch) await take(sender, items).catch(() => {})
    })
    return running
  }

  return {
    add(sender, items) {
      waiting.set(sender, [...(waiting.get(sender) ?? []), ...items])
      count += items.length
      if (count >= most) void flush()
      else timer ??= setTimeout(() => void flush(), wait)
    },
    idle: () => flush(),
  }
}
