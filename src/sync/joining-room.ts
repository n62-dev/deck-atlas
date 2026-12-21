import { userIdOf } from '../crypto/identity'
import { checkCode, commitTo, keysOfCode, newJoinNonce, pairSuite, readCommit, readNonce, type Welcome } from '../crypto/joining'
import { type PublicKeys } from '../crypto/keys'
import { wireKeys, type Rank } from '../crypto/list'
import { deferred, MAX_BAD_HELLOS, open, REJOIN_WAIT, STAY, stopping, versionOf, WELCOME_WAIT, type JoinOptions } from './joining-open'
import { kindOf, note } from './log'
import { message, parse, readRank } from './members-wire'
import { PROTOCOL } from './protocol'

import type { Intro } from './joining-open'

export { EXPIRES, REJOIN_WAIT, STAY, WELCOME_WAIT, type Intro, type JoinOptions } from './joining-open'
export { joinAsNew, type NewSide } from './joining-new'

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
 * Both leave after `expires` in any case. `hello` and `intro` carry the protocol version (`protocol.ts`): a side whose peer speaks another version goes no further with it (`outdated`, with which
 * device is the older one; the other side finds out the same way from the `intro` that the admin still sends), and looks again at a hello that comes again. A hello again from the device that is listened to (it dropped out and came back) is answered with what was sent so far, and the new
 * device answers a repeated `intro` of its admin with its `reveal` again (same nonce), so that a short drop loses nothing. The new device tells `stopped` when it gives up or is
 * cancelled; the admin's side takes the room's `expires` as the same.
 */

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
  /** The room's time is up (`expires`, from the start of the joining): nothing will come, and nothing is signed either; not the new device's doing (bug hunt J10). */
  expired: Promise<void>
  /** The new device runs another protocol version (`protocol.ts`): it is not gone on with. Which of the two is the older one: this device or the other. */
  outdated: Promise<'this' | 'other'>
  /** This side stops: tells the other, and leaves the room. */
  stop: () => Promise<void>
  close: () => Promise<void>
}

export async function joinAsAdmin(options: JoinOptions & { intro: Intro; refuses?: (id: string) => Promise<boolean> }): Promise<AdminSide> {
  let who: { peerId: string; userId: string } | null = null
  /** What `hello` said, kept until the reveal. */
  let pending: { keys: PublicKeys; commit: string; compare: boolean; refused: boolean } | null = null
  /** The commitment of the hello that was listened to: a hello again with another one is not (bug hunt J5), its reveal could not match. */
  let committed: string | null = null
  let namesSent = false
  let welcomed = false
  let isRefused = false
  /** The new device is in the room (it said hello and has not left since); `arrived` settles when it comes back. */
  let here = false
  let hasStopped = false
  const [candidate, resolveCandidate] = deferred<Candidate>()
  const [went, resolveWent] = deferred<{ rank: Rank | null }>()
  const [stopped, resolveStopped] = deferred<void>()
  const [expired, resolveExpired] = deferred<void>()
  // Let, not const: a send that failed after the device's leave had resolved it starts it again (bug hunt J1: else the next welcome would leave the room as soon as it is handed off).
  let [gone, resolveGone] = deferred<void>()
  const [outdated, resolveOutdated] = deferred<'this' | 'other'>()
  const protocol = options.protocol ?? PROTOCOL
  let [arrived, resolveArrived] = deferred<void>()
  const halt = () => ((hasStopped = true), resolveStopped())
  const opened = await open(options, () => who?.userId ?? null)
  const { actions, gate } = opened
  void opened.expired.then(() => ((hasStopped = true), resolveExpired()))
  // A leave before the welcome was sent is only a drop (a phone that locked, an app that was switched away): it may come back, with the same Trystero id, and it is told again (`again`).
  opened.room.onPeerLeave(({ peerId }) => {
    if (peerId !== who?.peerId) return
    here = false
    ;[arrived, resolveArrived] = deferred<void>()
    if (welcomed) resolveGone()
  })
  opened.room.onPeerJoin(({ peerId, userId }) => who && userId === who.userId && returned(peerId))
  const bad = new Map<string, number>()
  const [nonce, suite] = [options.nonce ?? newJoinNonce(), pairSuite(options.own, options.scanned)]

  const returned = (peerId: string) => {
    if (who) who = { peerId, userId: who.userId }
    here = true
    resolveArrived()
  }
  const sendIntro = (peerId: string) => actions.intro.send(message({ keys: wireKeys(opened.publicKeys), nonce, text: options.byText === true, protocol }), { target: peerId }).catch(error => note('send failed', kindOf(error)))
  const sendNames = (peerId: string) => actions.names.send(message({ ...options.intro }), { target: peerId }).catch(error => note('send failed', kindOf(error)))
  const sendRefused = (peerId: string) => actions.refused.send(message({}), { target: peerId }).catch(error => note('send failed', kindOf(error)))

  /** A hello again from the device that is listened to: it dropped out and came back. It is sent what was sent before (the nonce is the same, so the check code is too). */
  const again = async (peerId: string) => {
    returned(peerId)
    note('joining', 'hello again')
    await sendIntro(peerId)
    if (namesSent) await sendNames(peerId)
    if (isRefused) await sendRefused(peerId)
  }

  const introduce = async () => {
    await candidate
    if (namesSent || isRefused || !who) return
    namesSent = true
    await sendNames(who.peerId)
    note('joining', 'names sent')
  }

  actions.hello.onMessage(async (text, { peerId, userId }) => {
    const body = parse(text)
    if (who) {
      if (userId !== who.userId) return
      const same = versionOf(body, protocol)
      if (same === 'same') {
        if (readCommit(body?.commit) === committed) await again(peerId)
        else note('joining', 'hello with another commitment ignored')
      }
      else if (same !== 'bad') resolveOutdated(same)
      return
    }
    const keys = await keysOfCode(body?.keys, options.scanned).catch(() => null)
    const commit = readCommit(body?.commit)
    // The keys have to be the scanned ones, and the phone on the line has to hold the connection key of those keys.
    const found = keys && commit && await userIdOf(keys) === userId ? versionOf(body, protocol) : 'bad'
    if (!keys || !commit || found === 'bad') {
      bad.set(peerId, (bad.get(peerId) ?? 0) + 1)
      if ((bad.get(peerId) ?? 0) >= MAX_BAD_HELLOS) gate.block(userId)
      return
    }
    if (who) return
    if (found !== 'same') {
      // Not gone on with, but told the same intro as any device: it finds out from its version in it, as this side did from its hello. A hello again is looked at anew.
      resolveOutdated(found)
      await sendIntro(peerId)
      return
    }
    who = { peerId, userId }
    committed = commit
    here = true
    note('joining', 'hello received')
    note('joining', 'candidate')
    const refused = (await options.refuses?.(options.scanned.hash).catch(() => false)) === true
    pending = { keys, commit, compare: options.byText === true || body?.text === true, refused }
    await sendIntro(peerId)
    note('joining', `intro sent${refused ? ', refused' : ''}`)
  })
  actions.reveal.onMessage(async (text, { peerId, userId }) => {
    const waiting = pending
    if (userId !== who?.userId || !waiting) return
    pending = null
    note('joining', 'reveal received')
    const revealed = readNonce(parse(text)?.nonce)
    if (!revealed || await commitTo(suite, revealed) !== waiting.commit) {
      // Not the nonce it committed to: it changed its mind after it saw ours. That ends here, and the sender is not listened to again.
      note('joining', 'bad reveal')
      gate.block(userId)
      halt()
      return
    }
    resolveCandidate({ id: options.scanned.hash, keys: waiting.keys, userId, check: await checkCode(options.own, options.scanned, { admin: nonce, device: revealed }), compare: waiting.compare })
    if (waiting.refused) {
      // It gets nothing of the group, only the word that it was removed (it shows it after the comparison, if there is one).
      isRefused = true
      await sendRefused(peerId)
    } else if (!waiting.compare) await introduce() // Nothing to compare when both scanned: the names go at once.
  })
  actions.stopped.onMessage((_, { userId }) => userId === who?.userId && halt())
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
    candidate, went, stopped, expired, outdated, introduce,
    stop: () => stopping(actions, opened),
    welcome: async welcome => {
      if (!who) throw new RangeError('Nobody has joined this room')
      await went
      // A drop is waited out for a while: the device may be back in a moment. One that stopped, or is not back, is not sent to (nothing is lost: asking again sends it).
      if (!here && !hasStopped) {
        let timer: ReturnType<typeof setTimeout> | undefined
        await Promise.race([arrived, new Promise<void>(done => (timer = setTimeout(done, options.rejoinWait ?? REJOIN_WAIT)))])
        clearTimeout(timer)
      }
      if (!here || hasStopped) throw new RangeError('The new device is not in the room')
      const text = message({ ...welcome })
      // From here a leave of the new device counts: it has the welcome (or gave up).
      welcomed = true
      try {
        await actions.welcome.send(text, { target: who.peerId })
      } catch (error) {
        // Not sent: the room stays for another try (asking again), until its time is up or the screen closes it.
        welcomed = false
        ;[gone, resolveGone] = deferred<void>()
        throw error
      }
      note('joining', `welcome sent, ${text.length} bytes`)
      // Not left at once: a send is done when its last chunk is handed to the connection, and leaving closes it, so a welcome still on its way would be lost (worse to a slow phone).
      // The new device leaves when it has the welcome (or gave up); at most `STAY` from here, so the room can't be kept for ever.
      const limit = setTimeout(resolveGone, options.stay ?? STAY)
      void gone.then(() => clearTimeout(limit)).then(opened.close).catch(error => note('send failed', kindOf(error)))
    },
    // The admin's screen closes right after Add: once the welcome is on its way, that waits for the stay above instead of cutting it short.
    // Before the welcome a close is a stop (bug hunt J6): an Add that is still signing finds it and takes nothing.
    close: () => {
      if (welcomed) return gone.then(opened.close)
      halt()
      return opened.close()
    },
  }
}
