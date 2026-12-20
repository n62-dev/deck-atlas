import { it } from 'vitest'
import { gzip, toBase64 } from '../../src/sync/bytes'
import { canonical } from '../../src/core/values'
import type { Stored } from '../../src/core/merge'
import { madeUpGroup } from '../../tools/measure-sharing/made-up-group'

/**
 * What signing costs for 10 years of the made-up group, measured three ways: a signature per field, per edit (several fields at once),
 * per record. Signatures of 64 bytes (ECDSA P-256) and of 3309 (ML-DSA-65, here random bytes of that length). Run with
 *   npx vitest run -c spikes/members/vitest.config.ts spikes/members/sizes.test.ts --silent=false
 */
const YEARS = Number(process.env.YEARS ?? 10)
/** Edits after creation, by guess: each deck changed 5 times a year, each player once. More than the group does. */
const DECK_EDITS_A_YEAR = 5, PLAYER_EDITS_A_YEAR = 1

interface Op { record: string; time: number; fields: Record<string, unknown> }

/** The made-up group as edits: each record made in one, then later edits of a few fields. */
function edits(group: Stored[]): Op[] {
  const ops: Op[] = []
  let n = 0
  for (const record of group) {
    const { id, edits: _, ...fields } = record as Stored & Record<string, unknown>
    ops.push({ record: id, time: 0, fields })
    const kind = id.split('/')[0]
    const later = kind === 'decks' ? DECK_EDITS_A_YEAR * YEARS : kind === 'players' ? PLAYER_EDITS_A_YEAR * YEARS : (fields.winningMove ? 1 : 0)
    for (let i = 0; i < later; i++) {
      const name = kind === 'decks' ? ['label', 'bracket', 'mix', 'description'][n++ % 4] : kind === 'players' ? 'name' : 'winningMove'
      ops.push({ record: id, time: i + 1, fields: { [name]: fields[name] } })
    }
  }
  return ops
}

const SIGNER = 'k'.repeat(43), b64 = (bytes: number) => Math.ceil(bytes / 3) * 4
/** What one signed edit adds to a record beyond its values: suite, signer (a hash of its keys), time, signature. */
const overhead = (signature: number) => `{"suite":1,"by":"${SIGNER}","time":1766000000000,"sig":""}`.length + b64(signature)

async function packed(records: unknown[]) {
  return toBase64(new Uint8Array(await gzip(JSON.stringify(records)))).length
}

it('measures', async () => {
  const group = madeUpGroup(150 * YEARS)
  const ops = edits(group)
  const fieldCount = group.reduce((sum, record) => sum + Object.keys(record.edits).length, 0)
  // Edits that still decide a field, when only those are kept (the others merged away), and the fields they lost.
  const winners = new Map<string, Op>()
  for (const op of ops) for (const name of Object.keys(op.fields)) winners.set(`${op.record} ${name}`, op)
  const surviving = new Set(winners.values())
  const lostFields = [...surviving].reduce((sum, op) => sum + Object.keys(op.fields).filter(name => winners.get(`${op.record} ${name}`) !== op).length, 0)
  const ways = {
    'per field': { signatures: fieldCount, extra: 0 },
    'per edit, all kept': { signatures: ops.length, extra: ops.reduce((sum, op) => sum + canonical(op.fields).length, 0) - canonical(group.map(({ edits: _, ...rest }) => rest)).length },
    'per edit, winners kept': { signatures: surviving.size, extra: lostFields * (b64(32) + 4) },
    'per record': { signatures: group.length, extra: 0 },
    'after a Fresh start': { signatures: 0, extra: ops.length * 0 + surviving.size * (b64(32) + 3) },
  }
  const base = JSON.stringify(group).length
  const basePacked = await packed(group)
  console.log(`${YEARS} years: ${group.length} records, ${ops.length} edits, ${fieldCount} edited fields; data ${(base / 2 ** 20).toFixed(1)} MiB, file ${(basePacked / 2 ** 20).toFixed(1)} MiB`)
  for (const [name, { signatures, extra }] of Object.entries(ways)) {
    for (const signature of [64, 3309]) {
      if (name === 'after a Fresh start' && signature === 3309) continue
      const added = signatures * overhead(signature) + extra
      // Signatures don't compress: random bytes as base64. The rest of the added text compresses like the data.
      const sample = Array.from({ length: Math.min(signatures, 4000) }, () => toBase64(crypto.getRandomValues(new Uint8Array(signature))))
      const perSig = signatures ? (await packed(sample)) / sample.length : 0
      console.log(`${name.padEnd(24)} ${String(signature).padStart(4)} B: ${String(signatures).padStart(6)} signatures, +${(added / 2 ** 20).toFixed(2)} MiB stored, file +${((signatures * perSig + extra / 4) / 2 ** 20).toFixed(2)} MiB`)
    }
  }

  // Time on this computer for every signature once, as a phone that gets everything new would.
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'])
  const payloads = ops.map(op => new TextEncoder().encode(canonical({ suite: 1, group: 'g', by: SIGNER, ...op })))
  let start = performance.now()
  const sigs = []
  for (const payload of payloads) sigs.push(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, payload))
  const signMs = performance.now() - start
  start = performance.now()
  for (let i = 0; i < payloads.length; i++) await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, sigs[i], payloads[i])
  const verifyMs = performance.now() - start
  start = performance.now()
  await Promise.all(payloads.map((payload, i) => crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, sigs[i], payload)))
  const together = performance.now() - start
  console.log(`P-256 here (Node ${process.version}): ${payloads.length} edits, signing ${(signMs / payloads.length).toFixed(3)} ms each, verifying one after another ${(verifyMs / 1000).toFixed(2)} s, all at once ${(together / 1000).toFixed(2)} s`)
})
