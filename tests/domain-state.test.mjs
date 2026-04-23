import test from 'node:test'
import assert from 'node:assert/strict'

import { buildObservedDomainState, buildTrustedSnapshot, prepareTrustedSnapshot } from '../src/lib/domain-state.mjs'

test('keeps first observed visit untrusted until the user saves it', () => {
  const state = buildObservedDomainState({
    hostname: 'app.uniswap.org',
    policy: {
      isCryptoSensitive: true,
      isPinned: true
    },
    existingState: {
      lastSnapshot: {
        ipAddresses: ['104.18.10.1'],
        observedAt: '2026-04-23T08:00:00.000Z'
      }
    },
    currentSnapshot: {
      ipAddresses: ['185.221.44.10'],
      observedAt: '2026-04-23T08:01:00.000Z'
    },
    risk: {
      level: 'high',
      shouldBlock: true,
      summary: 'This site looks different from the version you trusted before.',
      reasons: ['IP address changed', 'Pinned crypto domain']
    },
    snapshotDiff: [
      {
        key: 'ipAddresses',
        label: 'Server location',
        before: '104.18.10.1',
        now: '185.221.44.10'
      }
    ]
  })

  assert.equal(state.trustedSnapshot, null)
  assert.equal(state.risk.level, 'low')
  assert.equal(state.risk.shouldBlock, false)
  assert.match(state.risk.summary, /no trusted version saved yet/i)
  assert.deepEqual(state.snapshotDiff, [])
})

test('adds trustedAt metadata when the current version is explicitly trusted', () => {
  const trustedSnapshot = buildTrustedSnapshot({
    ipAddresses: ['104.18.10.1'],
    tlsFingerprint: 'fingerprint-a',
    observedAt: '2026-04-23T08:00:00.000Z'
  })

  assert.deepEqual(trustedSnapshot, {
    ipAddresses: ['104.18.10.1'],
    tlsFingerprint: 'fingerprint-a',
    observedAt: '2026-04-23T08:00:00.000Z',
    trustedAt: '2026-04-23T08:00:00.000Z'
  })
})

test('fails closed when current trust snapshot could not be refreshed', () => {
  const trustedSnapshot = prepareTrustedSnapshot({
    lastSnapshot: {
      ipAddresses: ['104.18.10.1'],
      observedAt: '2026-04-23T08:00:00.000Z'
    },
    refreshedSnapshot: null,
    requireFreshSnapshot: true
  })

  assert.equal(trustedSnapshot, null)
})

test('falls back to the last snapshot only when a fresh snapshot is not required', () => {
  const trustedSnapshot = prepareTrustedSnapshot({
    lastSnapshot: {
      ipAddresses: ['104.18.10.1'],
      observedAt: '2026-04-23T08:00:00.000Z'
    },
    refreshedSnapshot: null,
    requireFreshSnapshot: false
  })

  assert.deepEqual(trustedSnapshot, {
    ipAddresses: ['104.18.10.1'],
    observedAt: '2026-04-23T08:00:00.000Z',
    trustedAt: '2026-04-23T08:00:00.000Z'
  })
})
