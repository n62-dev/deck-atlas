import { userIdOf } from '../crypto/identity'
import { checkCode, commitTo, keysOfCode, newJoinNonce, pairSuite, readCommit, readNonce, type Welcome } from '../crypto/joining'
import { type PublicKeys } from '../crypto/keys'
import { wireKeys, type Rank } from '../crypto/list'
import { deferred, MAX_BAD_HELLOS, open, STAY, stopping, WELCOME_WAIT, type JoinOptions } from './joining-open'
import { kindOf, note } from './log'
import { message, parse, readRank } from './members-wire'

export { EXPIRES, STAY, WELCOME_WAIT, type JoinOptions } from './joining-open'

/**
 * The one-time joining room (docs/members-design.md section 4, Norman, 2026-12-20). Each phone scanned the other's code, so both can work out the room and
 * the check code (src/crypto/joining.ts) and nobody else can. In it:
 * 1. the new device sends `hello` with its whole keys, a commitment to a random nonce of its own and whether it got the admin's code as text; the admin's device checks the
 *    keys against the hash it scanned, and that the sender's Trystero user id is the one of those keys, so whoever is on the line holds the key; only that one phone is listened
 *    to from then on;
 * 2. the admin's device sends `intro` with its own keys (checked the same way against the code the new device scanned), a nonce of its own and whether it got the new device's
 *    code as text (a device the admin refuses, one it removed before, gets this too, and then `refused` after its `reveal`; nothing else is sent to it);
 * 3. the new device answers with `reveal`, its nonce; the admin's device checks it against the commitment (a mismatch blocks the sender and ends it: `stopped`). Now both
 *    sides can work out the check code (src/crypto/joining.ts), which depends on both nonces: the new device committed to its nonce before it saw the admin's, so neither can pick
 *    a nonce to make two different pairs of codes agree (review F8);
 * 4. if either side got the other's code as text (a typed or pasted code, or a link: review F9), the two people compare the check codes, and the admin's person says "Matches":
 *    only then does the admin's device send `names`, what the new device shows before it goes on (the group and the admin; nothing of the members' names). If both scanned, nothing is
 *    to be compared and `names` follow at once. (Review F18: a swapped code never learns the group's name.) `refused` goes after `reveal` too, and a new device that compared
 *    the codes shows it only once they matched, so a swapped code can't make it offer "Join again" (re-review N5);
 * 5. the new device's user confirms: `go`, with the rank of the list it holds if it holds one (a listed device that was away comes back this way); the admin's side takes it only after
 *    it sent `names`;
 * 6. the admin's side (its user picks the player, kind and label, and signs with the passkey in src/members-link.ts) sends `welcome`: the lists and the gift.
 * `stopped`: either person said the check codes differ (or went back); the other side is told, so that neither waits for nothing.
 * The new device leaves once it has the welcome (or gave up: no welcome within `WELCOME_WAIT` of its `go`, or its user cancelled). The admin's side stays after it sent the welcome until
 * the new device has left, at most `STAY` (a send is done when its last chunk is handed to the connection, and leaving closes the connection: what is still on its way would be lost).
 * Both leave after `expires` in any case.
 */

/** What the new device shows before it goes on: the group and who is its admin. Plain text, and only that. */
export interface Intro {
  group: string
  groupName: string
  adminName: string
}

function readIntro(body: Record<string, unknown>): Intro | null {
  const { group, groupName, adminName } = body
  const ok = (value: unknown, max: number): value is string => typeof value === 'string' && value.length >= 1 && value.length <= max
  return ok(group, 100) && /^[A-Za-z0-9_-]+$/.test(group) && ok(groupName, 100) && ok(adminName, 100) ? { group, groupName, adminName } : null
}

export interface Candidate {
  /** The phone id: what the new device's code showed. */
  id: string
  keys: PublicKeys
  userId: string
  /** The check code of both codes and both nonces. */
  check: string
  /** Either side got the other's code as text: the two people compare the check codes before the admin goes on (`introduce`). */
  compare: boolean
}

export interface AdminSide {
  /** The new device, once its keys have been checked against its code and its nonce against its commitment. A refused device comes the same way. */
  candidate: Promise<Candidate>
  /** Sends `names` once, after the two people said the check codes match. Without anything to compare this is done at once. Does nothing for a refused device. */
  introduce: () => Promise<void>
  /** Its user confirmed (`go`); the rank of the list it holds, null if it holds none. */
  went: Promise<{ rank: Rank | null }>
  /** Sends the welcome (after `went`). The room is left later, once the new device has left it (at most `STAY`), not before this returns. */
  welcome: (welcome: Welcome) => Promise<void>
  /** The new device's person stopped (the check codes differ), or it sent a reveal that is not its commitment: nothing will come. */
  stopped: Promise<void>
  /** This side stops: tells the other, and leaves the room. */
  stop: () => Promise<void>
  close: () => Promise<void>
}

export async function joinAsAdmin(options: JoinOptions & { intro: Intro; refuses?: (id: string) => Promise<boolean> }): Promise<AdminSide> {
  let who: { peerId: string; userId: string } | null = null
  /** What `hello` said, kept until the reveal. */
  let pending: { keys: PublicKeys; commit: string; compare: boolean; refused: boolean } | null = null
  let namesSent = false
  let welcomed = false
  let isRefused = false
  const [candidate, resolveCandidate] = deferred<Candidate>()
  const [went, resolveWent] = deferred<{ rank: Rank | null }>()
  const [stopped, resolveStopped] = deferred<void>()
  const [gone, resolveGone] = deferred<void>()
  const opened = await open(options, () => who?.userId ?? null)
  const { actions, gate } = opened
  opened.room.onPeerLeave(({ peerId }) => peerId === who?.peerId && resolveGone())
  const bad = new Map<string, number>()
  const [nonce, suite] = [options.nonce ?? newJoinNonce(), pairSuite(options.own, options.scanned)]

  const introduce = async () => {
    await candidate
    if (namesSent || isRefused || !who) return
    namesSent = true
    await actions.names.send(message({ ...options.intro }), { target: who.peerId }).catch(error => note('send failed', kindOf(error)))
    note('joining', 'names sent')
  }

  actions.hello.onMessage(async (text, { peerId, userId }) => {
    if (who) return
    const body = parse(text)
    const keys = await keysOfCode(body?.keys, options.scanned).catch(() => null)
    const commit = readCommit(body?.commit)
    // The keys have to be the scanned ones, and the phone on the line has to hold the connection key of those keys.
    if (!keys || !commit || await userIdOf(keys) !== userId) {
      bad.set(peerId, (bad.get(peerId) ?? 0) + 1)
      if ((bad.get(peerId) ?? 0) >= MAX_BAD_HELLOS) gate.block(userId)
      return
    }
    if (who) return
    who = { peerId, userId }
    note('joining', 'hello received')
    note('joining', 'candidate')
    const refused = (await options.refuses?.(options.scanned.hash).catch(() => false)) === true
    pending = { keys, commit, compare: options.byText === true || body?.text === true, refused }
    await actions.intro.send(message({ keys: wireKeys(opened.publicKeys), nonce, text: options.byText === true }), { target: peerId }).catch(error => note('send failed', kindOf(error)))
    note('joining', `intro sent${refused ? ', refused' : ''}`)
  })
  actions.reveal.onMessage(async (text, { userId }) => {
    const waiting = pending
    if (userId !== who?.userId || !waiting) return
    pending = null
    note('joining', 'reveal received')
    const revealed = readNonce(parse(text)?.nonce)
    if (!revealed || await commitTo(suite, revealed) !== waiting.commit) {
      // Not the nonce it committed to: it changed its mind after it saw ours. That ends here, and the sender is not listened to again.
      note('joining', 'bad reveal')
      gate.block(userId)
      resolveStopped()
      return
    }
    resolveCandidate({ id: options.scanned.hash, keys: waiting.keys, userId, check: await checkCode(options.own, options.scanned, { admin: nonce, device: revealed }), compare: waiting.compare })
    if (waiting.refused) {
      // It gets nothing of the group, only the word that it was removed (it shows it after the comparison, if there is one).
      isRefused = true
      await actions.refused.send(message({}), { target: who?.peerId }).catch(error => note('send failed', kindOf(error)))
    } else if (!waiting.compare) await introduce() // Nothing to compare when both scanned: the names go at once.
  })
  actions.stopped.onMessage((_, { userId }) => userId === who?.userId && resolveStopped())
  actions.go.onMessage((text, { userId }) => {
    if (userId !== who?.userId || !namesSent) return
    const message = parse(text)
    const rank = message?.rank === null ? null : readRank(message?.rank)
    if (message && (message.rank === null || rank)) {
      note('joining', 'go received')
      resolveWent({ rank })
    }
  })
  return {
    candidate, went, stopped, introduce,
    stop: () => stopping(actions, opened),
    welcome: async welcome => {
      if (!who) throw new RangeError('Nobody has joined this room')
      await went
      const [peerId, text] = [who.peerId, message({ ...welcome })]
      // Not left at once: a send is done when its last chunk is handed to the connection, and leaving closes it, so a welcome still on its way would be lost (worse to a slow phone).
      // The new device leaves when it has the welcome (or gave up); at most `STAY` from here, so the room can't be kept for ever, even if the send fails.
      welcomed = true
      const limit = setTimeout(resolveGone, options.stay ?? STAY)
      void gone.then(() => clearTimeout(limit)).then(opened.close).catch(error => note('send failed', kindOf(error)))
      await actions.welcome.send(text, { target: peerId })
      note('joining', `welcome sent, ${text.length} bytes`)
    },
    // The admin's screen closes right after Add: once the welcome is on its way, that waits for the stay above instead of cutting it short.
    close: () => (welcomed ? gone.then(opened.close) : opened.close()),
  }
}

export interface NewSide {
  /** The check code of both codes and both nonces, once the admin's keys and nonce are in (the admin's `intro` message). */
  check: Promise<string>
  /** Either side got the other's code as text: the two people compare the check codes, and the admin's person says "Matches" before `intro` comes. */
  compare: Promise<boolean>
  /** The group and the admin, once the admin's person has said the codes match (at once when both scanned). */
  intro: Promise<Intro>
  /** The admin's device refused this device (it removed it before): it has to join with new keys. Instead of `names`, after the check code. */
  refused: Promise<void>
  /** The admin's person stopped (the check codes differ): nothing will come. */
  stopped: Promise<void>
  /** This side stops: tells the other, and leaves the room. */
  stop: () => Promise<void>
  /** The user confirmed (after `intro`). `rank`: the list this device holds for the group in the intro, if any. */
  go: (rank: Rank | null) => Promise<void>
  /** The welcome from the admin's device, to be opened with `openWelcome` (or taken list by list by a device that holds one). null if none came in time after `go`, or `giveUp` was called. */
  welcome: Promise<Welcome | null>
  /** Stops waiting for the welcome at once (the user cancelled): `welcome` resolves null. Does nothing once the welcome is in. */
  giveUp: () => void
  close: () => Promise<void>
}

/** `scanned` is the admin's code. */
export async function joinAsNew(options: JoinOptions): Promise<NewSide> {
  let who: { peerId: string; userId: string } | null = null
  let named = false
  const [check, resolveCheck] = deferred<string>()
  const [compare, resolveCompare] = deferred<boolean>()
  const [intro, resolveIntro] = deferred<Intro>()
  const [welcome, resolveWelcome] = deferred<Welcome | null>()
  const [refused, resolveRefused] = deferred<void>()
  const [stopped, resolveStopped] = deferred<void>()
  let settled = false
  let waiting: ReturnType<typeof setTimeout> | undefined
  const settle = (value: Welcome | null) => {
    clearTimeout(waiting)
    settled = true
    resolveWelcome(value)
  }
  // The commitment is worked out before the room is joined: a peer that is there already is announced at once, and the hello is sent then.
  const nonce = options.nonce ?? newJoinNonce()
  const commit = await commitTo(pairSuite(options.own, options.scanned), nonce)
  const opened = await open(options, () => who?.userId ?? null)
  const { actions, gate } = opened
  const bad = new Map<string, number>()
  const hello = message({ keys: wireKeys(opened.publicKeys), commit, text: options.byText === true })

  opened.room.onPeerJoin(({ peerId }) => void actions.hello.send(hello, { target: peerId }).then(() => note('joining', 'hello sent'), error => note('send failed', kindOf(error))))
  actions.intro.onMessage(async (text, { peerId, userId }) => {
    if (who) return
    const body = parse(text)
    const keys = await keysOfCode(body?.keys, options.scanned).catch(() => null)
    const adminNonce = readNonce(body?.nonce)
    const textFlag = body?.text
    if (!keys || !adminNonce || (textFlag !== undefined && typeof textFlag !== 'boolean') || await userIdOf(keys) !== userId) {
      bad.set(peerId, (bad.get(peerId) ?? 0) + 1)
      if ((bad.get(peerId) ?? 0) >= MAX_BAD_HELLOS) gate.block(userId)
      return
    }
    if (who) return
    who = { peerId, userId }
    note('joining', 'intro received')
    resolveCompare(options.byText === true || textFlag === true)
    resolveCheck(await checkCode(options.own, options.scanned, { admin: adminNonce, device: nonce }))
    await actions.reveal.send(message({ nonce }), { target: peerId }).catch(error => note('send failed', kindOf(error)))
    note('joining', 'reveal sent')
  })
  actions.names.onMessage((text, { userId }) => {
    const body = parse(text)
    const read = body && readIntro(body)
    if (userId === who?.userId && !named && read) {
      named = true
      note('joining', 'names received')
      resolveIntro(read)
    }
  })
  actions.stopped.onMessage((_, { userId }) => userId === who?.userId && resolveStopped())
  // From the admin's device that sent `intro` (its keys were checked then), after this device's `reveal`.
  actions.refused.onMessage((_, { userId }) => userId === who?.userId && !named && resolveRefused())
  actions.welcome.onMessage((text, { userId }) => {
    const body = parse(text)
    if (userId === who?.userId && named && body && Array.isArray(body.lists) && !settled) {
      note('joining', `welcome received, ${text.length} bytes`)
      settle({ lists: body.lists, gift: body.gift })
    }
  })
  return {
    check, compare, intro, refused, stopped, welcome,
    stop: () => stopping(actions, opened),
    giveUp: () => {
      if (settled) return
      note('joining', 'cancelled')
      settle(null)
    },
    go: async rank => {
      if (!who || !named) throw new RangeError('The admin has not answered yet')
      // From here the welcome is waited for, but not for ever: if it never comes, whoever is joining is told it didn't work (`welcome` is null).
      if (!settled) {
        clearTimeout(waiting)
        waiting = setTimeout(() => {
          if (settled) return
          note('joining', 'welcome timeout')
          settle(null)
        }, options.welcomeWait ?? WELCOME_WAIT)
      }
      await actions.go.send(message({ rank }), { target: who.peerId })
      note('joining', 'go sent')
    },
    close: opened.close,
  }
}

