import { NEWS } from '../core/whats-new'

/** The day of the newest entry of "What’s new" that this phone has seen (`src/core/whats-new.ts`), in `localStorage`: per phone, not per group, and never shared. */
const KEY = 'deck-atlas-news-seen'

export const newsSeen = (storage: Pick<Storage, 'getItem'> = localStorage): string | null => storage.getItem(KEY)

/** The newest entry is seen: its window was closed, or the phone is new to the app. */
export function markNewsSeen(storage: Pick<Storage, 'setItem'> = localStorage): void {
  try {
    storage.setItem(KEY, NEWS[0].date)
  } catch {
    // Without storage it comes again at the next start.
  }
}
