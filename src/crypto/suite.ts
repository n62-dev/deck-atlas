import { canonical, utf8, type Bytes } from './bytes'

/**
 * A suite is a set of methods under one number. Everything signed or sealed carries the number of the suite it was made with, and nothing
 * else in this folder assumes a size or a curve: it all comes from the suite. A later suite (a hybrid with ML-DSA and ML-KEM) is another entry here
 * with its own code where this one has parameters. See section 6 of docs/members-design.md.
 */
export interface Suite {
  id: number
  /** The curve of both the signing and the sealing key. */
  curve: 'P-256' | 'P-384'
  /** Hashes everything, and is the hash inside ECDSA and HKDF. */
  hash: 'SHA-256' | 'SHA-384'
  /**
   * True if a phone has a P-256 key of its own for Trystero's connection (a suite whose signing key isn't P-256, or one that is not an ECDSA key). In suite 1
   * the signing key is the connection key. Optional so that a made-up suite in a test needn't say it; `hasOwnConnectionKey` also decides by the curve.
   */
  ownConnectionKey?: boolean
  /** The order of the curve: a signature is refused if its `s` is above half of it (see sign.ts). */
  order: bigint
}

/** Suite 1: P-256, since Ed25519 needs Chrome 137 and the app supports Chrome 111 and Safari 16.4. */
export const SUITE_1: Suite = {
  id: 1,
  curve: 'P-256',
  hash: 'SHA-256',
  order: 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551n,
}

/** The suites this app knows. A test may add a made-up one. */
export const SUITES: Record<number, Suite> = { [SUITE_1.id]: SUITE_1 }

/** Trystero's identity has to be a P-256 key, so a suite on another curve has a connection key of its own. */
export const hasOwnConnectionKey = (suite: Suite): boolean => suite.ownConnectionKey === true || suite.curve !== 'P-256'

export const isKnownSuite = (id: number): boolean => Object.hasOwn(SUITES, id)

export class UnknownSuiteError extends Error {
  constructor(readonly suite: number) {
    super(`Unknown suite ${suite}: update the app`)
  }
}

export function suiteOf(id: number): Suite {
  if (!isKnownSuite(id)) throw new UnknownSuiteError(id)
  return SUITES[id]
}

/** `deck-atlas:<purpose>:v1`. Trystero's own payloads start with `trystero:`, so one signature can never pass as the other. */
export function domainTag(purpose: string): string {
  if (!/^[a-z]+(-[a-z]+)*$/.test(purpose)) throw new RangeError(`Not a purpose: ${purpose}`)
  return `deck-atlas:${purpose}:v1`
}

/** What is signed, hashed or fed to a key derivation: the suite, the tag, then the data, one per line. The suite and tag are signed with it. */
export function signedBytes(suite: Suite, purpose: string, data: unknown): Bytes {
  return utf8(`${suite.id}\n${domainTag(purpose)}\n${canonical(data)}`)
}

/** The hash of exactly what a signature for the same suite, purpose and data would cover. */
export async function hashData(suite: Suite, purpose: string, data: unknown): Promise<Bytes> {
  return new Uint8Array(await crypto.subtle.digest(suite.hash, signedBytes(suite, purpose, data)))
}
