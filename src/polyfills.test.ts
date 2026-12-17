import { afterEach, describe, expect, it } from 'vitest'
import { addWithResolvers } from './polyfills'

type WithResolvers = { withResolvers?: () => { promise: Promise<unknown>, resolve: (value: unknown) => void, reject: (reason?: unknown) => void } }
const promise = Promise as WithResolvers
const real = promise.withResolvers

describe('Promise.withResolvers', () => {
  afterEach(() => { promise.withResolvers = real })

  it('works when the browser lacks it', async () => {
    delete promise.withResolvers
    addWithResolvers(Promise)
    expect(promise.withResolvers).not.toBe(real)

    const kept = promise.withResolvers!()
    kept.resolve('done')
    await expect(kept.promise).resolves.toBe('done')
    const refused = promise.withResolvers!()
    refused.reject(new Error('no'))
    await expect(refused.promise).rejects.toThrow('no')
  })

  it('leaves a real one alone', () => {
    expect(real).toBeTypeOf('function')
    addWithResolvers(Promise)
    expect(promise.withResolvers).toBe(real)
  })
})
