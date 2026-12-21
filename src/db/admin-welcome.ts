/**
 * Whether this phone has been shown the window that tells a new admin where the admin panel is (`AdminWelcome.svelte`). Kept in `localStorage` for each group, by its id, so it comes
 * once for each phone and group: right after starting a group, after taking over with the recovery code or a hand-over, or the first time an older admin opens the group's page.
 * Leaving the group forgets it.
 */
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const key = (group: string) => `deck-atlas-admin-welcome-${group}`

export const adminWelcomed = (group: string, storage: Store = localStorage): boolean => storage.getItem(key(group)) === '1'

export function markAdminWelcomed(group: string, storage: Store = localStorage): void {
  try {
    storage.setItem(key(group), '1')
  } catch {
    // Without storage it comes again next time, which is better than never.
  }
}

export const forgetAdminWelcome = (group: string, storage: Store = localStorage): void => storage.removeItem(key(group))
