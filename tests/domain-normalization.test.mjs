import test from 'node:test'
import assert from 'node:assert/strict'

import { getRegistrableDomain } from '../src/lib/domain-normalization.mjs'

test('extracts registrable domain from common hostname', () => {
  assert.equal(getRegistrableDomain('app.uniswap.org'), 'uniswap.org')
})

test('handles common multi-label public suffixes', () => {
  assert.equal(getRegistrableDomain('wallet.safe.co.uk'), 'safe.co.uk')
})

test('handles explicit country-code second-level suffixes we support', () => {
  assert.equal(getRegistrableDomain('app.safe.co.nz'), 'safe.co.nz')
  assert.equal(getRegistrableDomain('app.safe.com.mx'), 'safe.com.mx')
})

test('keeps ordinary gTLD subdomains scoped to their base domain', () => {
  assert.equal(getRegistrableDomain('app.docs.safe.com'), 'safe.com')
})

test('respects private suffixes so shared hosting domains do not collapse together', () => {
  assert.equal(getRegistrableDomain('foo.github.io'), 'foo.github.io')
  assert.equal(getRegistrableDomain('bar.vercel.app'), 'bar.vercel.app')
})

test('does not broaden scope for public suffix country-code patterns', () => {
  assert.equal(getRegistrableDomain('foo.bar.com.de'), 'bar.com.de')
})

test('falls back to the original host when no registrable domain exists', () => {
  assert.equal(getRegistrableDomain('127.0.0.1'), '127.0.0.1')
})
