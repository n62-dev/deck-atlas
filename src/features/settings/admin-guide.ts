/**
 * The admin's guide (Norman's pick A of mockups/admin-guide.html, 2026-12-25): what to do in each case, in short steps, and which pages of the admin
 * panel do it. The steps for the admin's own lost phone also stand on every other phone, over the field for the recovery code (`RecoverAdmin.svelte`): there they are needed.
 */
export interface GuideStep {
  text: string
  /** A detail, or where to find it. */
  note?: string
}

/** The pages of the admin panel that the guide opens. */
export type GuidePage = 'add' | 'devices' | 'fresh' | 'handover' | 'code'

export interface GuideCase {
  title: string
  steps: GuideStep[]
  /** The steps are one or the other, not one after the other: no numbers. */
  either?: true
  /** The first is the main button. */
  opens: GuidePage[]
}

const REMOVE_LOST: GuideStep = { text: 'Remove the lost phone', note: 'Admin › Devices' }
const KEEP_NEW_CODE: GuideStep = { text: 'Keep the new code', note: 'The old one stops working' }

export const GUIDE = {
  lost: {
    title: 'A lost phone',
    steps: [{ text: 'Remove the lost phone', note: 'Its games and decks stay' }, { text: 'Add the new phone', note: 'Pick the same player' }],
    opens: ['devices', 'add'],
  },
  leaves: {
    title: 'Someone leaves',
    steps: [{ text: 'Remove their phone', note: 'Their games and decks stay' }, { text: 'Open the app on every phone', note: 'Within 30 days, with yours open too' }],
    opens: ['devices'],
  },
  ownLost: {
    title: 'Your phone is lost',
    steps: [{ text: 'Take another phone of the group' }, { text: 'Paste the recovery code', note: 'Settings › your group › the shield' }, KEEP_NEW_CODE, REMOVE_LOST],
    opens: [],
  },
  ownNew: {
    title: 'You get a new phone',
    steps: [{ text: 'Add the new phone', note: 'Pick yourself' }, { text: 'Hand over to it', note: 'The old one is a member then' }, { text: 'Remove the old phone', note: 'On the new one' }],
    opens: ['add', 'handover'],
  },
  codeLost: {
    title: 'Recovery code lost',
    steps: [{ text: 'Make a new code', note: 'The old one stops working' }, { text: 'Keep it in your password manager', note: 'It is shown once' }],
    opens: ['code'],
  },
  broken: {
    title: 'Something is broken',
    steps: [{ text: 'One game is wrong', note: 'Chronicle › the game › the pen' }, { text: 'A lot is wrong', note: 'Fresh start, from a weekly snapshot' }],
    either: true,
    opens: ['fresh'],
  },
} satisfies Record<string, GuideCase>

export type GuideTopic = keyof typeof GUIDE
export const GUIDE_TOPICS = Object.keys(GUIDE) as GuideTopic[]
export const isGuideTopic = (page: string): page is GuideTopic => Object.hasOwn(GUIDE, page)

/** On a phone that isn't the admin's. */
export const ADMIN_LOST: GuideStep[] = [{ text: 'Paste the recovery code', note: 'This phone becomes the admin' }, KEEP_NEW_CODE, REMOVE_LOST]
