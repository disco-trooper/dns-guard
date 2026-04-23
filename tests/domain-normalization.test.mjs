import test from 'node:test'
import assert from 'node:assert/strict'

import { getRegistrableDomain } from '../src/lib/domain-normalization.mjs'

test('extracts registrable domain from common hostname', () => {
  assert.equal(getRegistrableDomain('app.uniswap.org'), 'uniswap.org')
})

test('handles common multi-label public suffixes', () => {
  assert.equal(getRegistrableDomain('wallet.safe.co.uk'), 'safe.co.uk')
})
