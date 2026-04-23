import test from 'node:test'
import assert from 'node:assert/strict'

import { extractTlsFingerprint } from '../src/lib/tls-security.mjs'

test('extracts sha256 fingerprint from Chrome securityInfo payload', () => {
  const fingerprint = extractTlsFingerprint({
    state: 'secure',
    certificates: [
      {
        fingerprint: {
          sha256: 'AB:CD:EF'
        }
      }
    ]
  })

  assert.equal(fingerprint, 'AB:CD:EF')
})

test('returns null when securityInfo does not include certificate fingerprints', () => {
  const fingerprint = extractTlsFingerprint({
    state: 'secure',
    certificates: []
  })

  assert.equal(fingerprint, null)
})
