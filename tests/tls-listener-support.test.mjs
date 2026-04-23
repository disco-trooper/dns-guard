import test from 'node:test'
import assert from 'node:assert/strict'

import { getTlsListenerRegistrationIssue } from '../src/lib/tls-listener-support.mjs'

test('classifies developer-flag securityInfo errors as expected fallback', () => {
  const issue = getTlsListenerRegistrationIssue(
    new Error('ExtraInfoSpec.securityInfo is allowed only with WebRequestSecurityInfo developer flag')
  )

  assert.equal(issue, 'developer-flag-required')
})

test('classifies unrelated listener failures as unexpected', () => {
  const issue = getTlsListenerRegistrationIssue(
    new Error('Something else failed while registering the listener')
  )

  assert.equal(issue, 'unexpected')
})
