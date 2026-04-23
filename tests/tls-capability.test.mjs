import test from 'node:test'
import assert from 'node:assert/strict'

import { buildTlsCapabilityStatus } from '../src/lib/tls-capability.mjs'

test('reports dns monitoring status when securityInfo is available', () => {
  const status = buildTlsCapabilityStatus({
    securityInfoAvailable: true
  })

  assert.deepEqual(status, {
    isSupported: true,
    label: 'Enhanced Signals',
    summary: 'DNS Guard is monitoring DNS changes and can use extra browser connection signals in this session.'
  })
})

test('reports dns monitoring status when securityInfo is unavailable', () => {
  const status = buildTlsCapabilityStatus({
    securityInfoAvailable: false
  })

  assert.deepEqual(status, {
    isSupported: false,
    label: 'DNS-Only Mode',
    summary: 'DNS Guard is monitoring DNS changes for this browser session.'
  })
})
