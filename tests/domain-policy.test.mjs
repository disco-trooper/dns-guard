import test from 'node:test'
import assert from 'node:assert/strict'

import { buildDomainPolicy } from '../src/lib/domain-policy.mjs'

test('treats known wallet and exchange domains as crypto-sensitive', () => {
  const policy = buildDomainPolicy({
    hostname: 'app.uniswap.org',
    registrableDomain: 'uniswap.org',
    pinnedDomains: []
  })

  assert.equal(policy.isCryptoSensitive, true)
  assert.equal(policy.isPinned, false)
})

test('does not treat unrelated subdomain as crypto-sensitive when target is exact-host only', () => {
  const policy = buildDomainPolicy({
    hostname: 'docs.uniswap.org',
    registrableDomain: 'uniswap.org',
    pinnedDomains: []
  })

  assert.equal(policy.isCryptoSensitive, false)
})

test('treats registrable target domains as crypto-sensitive for monitored subdomains', () => {
  const policy = buildDomainPolicy({
    hostname: 'www.curve.fi',
    registrableDomain: 'curve.fi',
    pinnedDomains: []
  })

  assert.equal(policy.isCryptoSensitive, true)
})

test('treats user pinned domain as blocking candidate even if not in built-in list', () => {
  const policy = buildDomainPolicy({
    hostname: 'safe.example',
    registrableDomain: 'safe.example',
    pinnedDomains: ['safe.example']
  })

  assert.equal(policy.isCryptoSensitive, false)
  assert.equal(policy.isPinned, true)
})
