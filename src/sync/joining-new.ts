import { userIdOf } from '../crypto/identity'
import { checkCode, commitTo, keysOfCode, newJoinNonce, pairSuite, readNonce, type Welcome } from '../crypto/joining'
import { wireKeys, type Rank } from '../crypto/list'
import { deferred, GOT_WAIT, LOOK_AGAIN, MAX_BAD_HELLOS, open, readIntro, stopping, versionOf, WELCOME_WAIT, type Intro, type JoinOptions } from './joining-open'
import { kindOf, note } from './log'
import { message, parse } from './members-wire'
import { PROTOCOL } from './protocol'

/** The new device's side of the one-time joining room; what happens in it is written at the top of `joining-room.ts`. */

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
  /** The admin's device runs another protocol version (`protocol.ts`): nothing will come. Which of the two is the older one: this device (update this app) or the other. */
  outdated: Promise<'this' | 'other'>
  /** The room's time (`expires`) is up before the welcome came: nothing will come. */
  expired: Promise<void>
  /** This side stops: tells the other, and leaves the room. */
  stop: () => Promise<void>
  /** The user confirmed (after `intro`). `rank`: the list this device holds for the group in the intro, if any. */
  go: (rank: Rank | null) => Promise<void>
  /** The welcome from the admin's device, to be opened with `openWelcome` (or taken list by list by a device that holds one). null if none came in time after `go`, or `giveUp` was called. */
  welcome: Promise<Welcome | null>
  /** Stops waiting at once (the user cancelled): `welcome` resolves null and the admin's side is told (`stopped`). Does nothing once the welcome is in. */
  giveUp: () => void
  /** The welcome was taken in: tells the admin's side, and waits until it has left (at most `GOT_WAIT`), so that leaving doesn't cut the word off. Never a throw. */
  got: () => Promise<void>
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
  const [expired, resolveExpired] = deferred<void>()
  const [outdated, resolveOutdated] = deferred<'this' | 'other'>()
  let settled = false
  let waiting: ReturnType<typeof setTimeout> | undefined
  /** The admin's side is told that this side gave up, so that it signs nothing for a device that is gone. Leaving waits for it. */
  let told: Promise<unknown> = Promise.resolve()
  let adminNonce: string | undefined
  /** The admin's build knows `got` (its intro says so); one of before 23 Dec 2026 doesn't. */
  let adminHears = false
  /** The welcome was taken in (`got`): said again if the admin comes back or sends the welcome again. */
  let taken = false
  const [adminLeft, resolveAdminLeft] = deferred<void>()
  /** Runs while the admin's device is missing (`LOOK_AGAIN`). */
  let looking: ReturnType<typeof setInterval> | undefined
  const settle = (value: Welcome | null) => {
    clearTimeout(waiting)
    clearInterval(looking)
    settled = true
    resolveWelcome(value)
  }
  const giveUp = () => {
    if (settled) return
    note('joining', 'gave up')
    // Not once the room was left (this device stopped itself, e.g. "already on this device"): nobody is there to tell, and the send would only log "disconnected".
    if (who && !opened.isClosed()) told = actions.stopped.send(message({}), { target: who.peerId }).catch(error => note('send failed', kindOf(error)))
    settle(null)
  }
  // The commitment is worked out before the room is joined: a peer that is there already is announced at once, and the hello is sent then.
  const nonce = options.nonce ?? newJoinNonce()
  const commit = await commitTo(pairSuite(options.own, options.scanned), nonce)
  const opened = await open(options, () => who?.userId ?? null)
  const { actions, gate } = opened
  const bad = new Map<string, number>()
  const protocol = options.protocol ?? PROTOCOL
  const hello = message({ keys: wireKeys(opened.publicKeys), commit, text: options.byText === true, confirms: options.confirms === true, protocol })

  void opened.expired.then(() => {
    if (settled) return
    note('joining', 'expired')
    resolveExpired()
    settle(null)
  })
  const reveal = (peerId: string) => actions.reveal.send(message({ nonce }), { target: peerId }).catch(error => note('send failed', kindOf(error)))
  const sendGot = async () => {
    if (who) await actions.got.send(message({}), { target: who.peerId }).then(() => note('joining', 'got sent'), error => note('send failed', kindOf(error)))
  }
  opened.room.onPeerLeave(({ peerId }) => {
    if (peerId !== who?.peerId) return
    if (taken) resolveAdminLeft()
    // One of the two dropped out. Trystero tries once when the line is back, which can be before the phone has its addresses again, and then only once a minute: entering the
    // room again makes it announce itself quickly (seen on a real phone, 24 Dec 2026).
    if (settled) return
    clearInterval(looking)
    looking = setInterval(opened.enterAgain, options.lookAgain ?? LOOK_AGAIN)
    options.onMissing?.(true)
  })
  opened.room.onPeerJoin(({ userId }) => {
    if (userId !== who?.userId) return
    clearInterval(looking)
    options.onMissing?.(false)
  })
  opened.room.onPeerJoin(({ peerId }) => void actions.hello.send(hello, { target: peerId }).then(() => note('joining', 'hello sent'), error => note('send failed', kindOf(error))))
  actions.intro.onMessage(async (text, { peerId, userId }) => {
    const body = parse(text)
    const heard = readNonce(body?.nonce)
    // The same admin again (it dropped out and came back): answered with the same reveal, and nothing starts over; its version is checked again.
    if (who) {
      if (userId !== who.userId || heard !== adminNonce) return
      const same = versionOf(body, protocol)
      if (same === 'same') {
        who = { peerId, userId }
        await reveal(peerId)
        if (taken) await sendGot()
      } else if (same !== 'bad') resolveOutdated(same)
      return
    }
    const keys = await keysOfCode(body?.keys, options.scanned).catch(() => null)
    const textFlag = body?.text
    // The version is read after the keys: only the admin the code names can make this device say that it differs. An admin of another version is not gone on with; a hello again is looked at anew.
    const valid = keys && heard && (textFlag === undefined || typeof textFlag === 'boolean') && await userIdOf(keys) === userId
    const found = valid ? versionOf(body, protocol) : 'bad'
    if (!keys || !heard || found === 'bad') {
      bad.set(peerId, (bad.get(peerId) ?? 0) + 1)
      if ((bad.get(peerId) ?? 0) >= MAX_BAD_HELLOS) gate.block(userId)
      return
    }
    if (who) return
    if (found !== 'same') return resolveOutdated(found)
    who = { peerId, userId }
    adminNonce = heard
    adminHears = body?.confirms === true
    note('joining', 'intro received')
    resolveCompare(options.byText === true || textFlag === true)
    resolveCheck(await checkCode(options.own, options.scanned, { admin: heard, device: nonce }))
    await reveal(peerId)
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
  /** (Re)starts the wait for the welcome; when it is up, whoever is joining is told it didn't work. */
  const waitForWelcome = () => {
    clearTimeout(waiting)
    waiting = setTimeout(() => {
      if (settled) return
      note('joining', 'welcome timeout')
      giveUp()
    }, options.welcomeWait ?? WELCOME_WAIT)
  }
  // A welcome that has started arriving from the admin is waited for (bug hunt J4): a bulk one takes a while, and the wait for it must not run out in the middle of it.
  // Not for ever: it gets a fresh wait of its own.
  // The wait restarts once, on the first start, so that the arriving welcome has a full wait of its own; a second start does not extend it again.
  let started = false
  opened.onStart('welcome', ({ userId }) => {
    if (userId !== who?.userId || !named || settled || started) return
    started = true
    waitForWelcome()
  })
  actions.welcome.onMessage((text, { userId }) => {
    // Sent again: the admin's side did not hear the first `got`.
    if (userId === who?.userId && taken) return void sendGot()
    const body = parse(text)
    if (userId === who?.userId && named && body && Array.isArray(body.lists) && !settled) {
      note('joining', `welcome received, ${text.length} bytes`)
      settle({ lists: body.lists, gift: body.gift })
    }
  })
  return {
    check, compare, intro, refused, stopped, expired, outdated, welcome, giveUp,
    stop: () => (clearInterval(looking), stopping(actions, opened)),
    go: async rank => {
      if (!who || !named) throw new RangeError('The admin has not answered yet')
      // From here the welcome is waited for, but not for ever: if it never comes, whoever is joining is told it didn't work (`welcome` is null).
      if (!settled) waitForWelcome()
      await actions.go.send(message({ rank }), { target: who.peerId })
      note('joining', 'go sent')
    },
    got: async () => {
      if (!adminHears) return
      taken = true
      await sendGot()
      let timer: ReturnType<typeof setTimeout> | undefined
      await Promise.race([adminLeft, new Promise<void>(done => (timer = setTimeout(done, GOT_WAIT)))])
      clearTimeout(timer)
    },
    close: async () => {
      clearInterval(looking)
      await told
      await opened.close()
    },
  }
}

