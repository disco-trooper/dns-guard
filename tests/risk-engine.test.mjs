import test from 'node:test'
import assert from 'node:assert/strict'

import { evaluateRisk } from '../src/lib/risk-engine.mjs'

test('keeps an untrusted site informational until the user saves a trusted version', () => {
  const risk = evaluateRisk({
    domain: 'app.uniswap.org',
    policy: {
      isCryptoSensitive: true,
      isPinned: true
    },
    previousSnapshot: null,
    currentSnapshot: {
      ipAddresses: ['104.18.10.1'],
      nameServers: ['ns1.cloudflare.com'],
      observedAt: '2026-04-23T08:00:00.000Z'
    }
  })

  assert.equal(risk.level, 'low')
  assert.equal(risk.shouldBlock, false)
  assert.match(risk.summary, /no trusted version saved yet/i)
  assert.deepEqual(risk.reasons, [])
})

test('marks pinned crypto domain as high risk when dns and tls both changed', () => {
  const risk = evaluateRisk({
    domain: 'app.uniswap.org',
    policy: {
      isCryptoSensitive: true,
      isPinned: true
    },
    previousSnapshot: {
      ipAddresses: ['104.18.10.1'],
      nameServers: ['ns1.cloudflare.com'],
      tlsFingerprint: 'old-fingerprint',
      trustedAt: '2026-04-20T08:00:00.000Z'
    },
    currentSnapshot: {
      ipAddresses: ['185.221.44.10'],
      nameServers: ['ns1.fake-host.net'],
      tlsFingerprint: 'new-fingerprint',
      observedAt: '2026-04-23T08:00:00.000Z'
    }
  })

  assert.equal(risk.level, 'high')
  assert.equal(risk.shouldBlock, true)
  assert.match(risk.summary, /looks different from the version you trusted before/i)
  assert.deepEqual(risk.reasons, [
    'IP address changed',
    'Name server changed',
    'TLS fingerprint changed',
    'Pinned crypto domain'
  ])
})

test('keeps non-sensitive domain at low risk for dns-only ttl-like drift', () => {
  const risk = evaluateRisk({
    domain: 'example.com',
    policy: {
      isCryptoSensitive: false,
      isPinned: false
    },
    previousSnapshot: {
      ipAddresses: ['192.0.2.10'],
      nameServers: ['ns1.example.net'],
      tlsFingerprint: 'same-fingerprint',
      trustedAt: '2026-04-10T08:00:00.000Z'
    },
    currentSnapshot: {
      ipAddresses: ['192.0.2.11'],
      nameServers: ['ns1.example.net'],
      tlsFingerprint: 'same-fingerprint',
      observedAt: '2026-04-23T08:00:00.000Z'
    }
  })

  assert.equal(risk.level, 'low')
  assert.equal(risk.shouldBlock, false)
  assert.deepEqual(risk.reasons, ['IP address changed'])
})

test('raises review risk for crypto-sensitive domain when cname route changes', () => {
  const risk = evaluateRisk({
    domain: 'app.uniswap.org',
    policy: {
      isCryptoSensitive: true,
      isPinned: false
    },
    previousSnapshot: {
      ipAddresses: ['104.18.10.1'],
      nameServers: ['ns1.cloudflare.com'],
      cnameChain: ['prod-router.cloudflare.net'],
      tlsFingerprint: null,
      trustedAt: '2026-04-20T08:00:00.000Z'
    },
    currentSnapshot: {
      ipAddresses: ['104.18.10.1'],
      nameServers: ['ns1.cloudflare.com'],
      cnameChain: ['unexpected-edge.fast-host.net'],
      tlsFingerprint: null,
      observedAt: '2026-04-23T08:00:00.000Z'
    }
  })

  assert.equal(risk.level, 'review')
  assert.equal(risk.shouldBlock, false)
  assert.deepEqual(risk.reasons, [
    'CNAME route changed',
    'Crypto-sensitive domain'
  ])
})

test('does not raise alert when pinned crypto domain has no network changes', () => {
  const risk = evaluateRisk({
    domain: 'app.uniswap.org',
    policy: {
      isCryptoSensitive: true,
      isPinned: true
    },
    previousSnapshot: {
      ipAddresses: ['104.18.10.1'],
      nameServers: ['ns1.cloudflare.com'],
      cnameChain: ['prod-router.cloudflare.net'],
      tlsFingerprint: null,
      trustedAt: '2026-04-20T08:00:00.000Z'
    },
    currentSnapshot: {
      ipAddresses: ['104.18.10.1'],
      nameServers: ['ns1.cloudflare.com'],
      cnameChain: ['prod-router.cloudflare.net'],
      tlsFingerprint: null,
      observedAt: '2026-04-23T08:00:00.000Z'
    }
  })

  assert.equal(risk.level, 'low')
  assert.equal(risk.shouldBlock, false)
  assert.deepEqual(risk.reasons, [])
})
