/**
 * Classify TLS listener registration failures so expected Chrome limitations
 * degrade cleanly to DNS-only mode without noisy error logging.
 *
 * @param {unknown} error
 * @returns {'developer-flag-required' | 'unexpected'}
 */
export function getTlsListenerRegistrationIssue(error) {
  const message = error instanceof Error ? error.message : String(error)

  if (
    message.includes('ExtraInfoSpec.securityInfo') &&
    message.includes('WebRequestSecurityInfo developer flag')
  ) {
    return 'developer-flag-required'
  }

  return 'unexpected'
}
