import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const readProjectFile = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

describe('deployed security boundaries', () => {
  it('keeps scripts same-origin', () => {
    const policy = readProjectFile('index.html').match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1]

    expect(policy).toContain("default-src 'self'")
    expect(policy).toContain("script-src 'self';")
    expect(policy).not.toContain('unsafe-eval')
  })

  it('caches only the app itself and never replaces a running version unasked', () => {
    const worker = readProjectFile('offline/service-worker.js')

    expect(worker).toContain("origin !== self.location.origin) return")
    expect(worker).not.toContain('cache.put')
    expect(worker.match(/skipWaiting/g)).toHaveLength(1)
    expect(worker).toContain("if (event.data === 'use-new-version') void self.skipWaiting()")
  })

  it('keeps dependency automation bounded and avoids duplicate branch CI', () => {
    const workflow = readProjectFile('.github/workflows/ci.yml')
    const dependabot = readProjectFile('.github/dependabot.yml')

    expect(workflow).toContain('push:\n    branches:\n      - main')
    expect(dependabot).toContain('routine-npm-updates:')
    expect(dependabot).toContain('routine-action-updates:')
    expect(dependabot).toContain('dependency-name: typescript')
    expect(dependabot).toContain('dependency-name: "@types/node"')
  })
})
