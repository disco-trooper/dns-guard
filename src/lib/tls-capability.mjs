/**
 * Build user-facing TLS capability status for the popup settings view.
 *
 * @param {{ securityInfoAvailable: boolean }} input
 * @returns {{ isSupported: boolean, label: string, summary: string }}
 */
export function buildTlsCapabilityStatus({ securityInfoAvailable }) {
  if (securityInfoAvailable) {
    return {
      isSupported: true,
      label: 'Enhanced Signals',
      summary: 'DNS Guard is monitoring DNS changes and can use extra browser connection signals in this session.'
    }
  }

  return {
    isSupported: false,
    label: 'DNS-Only Mode',
    summary: 'DNS Guard is monitoring DNS changes for this browser session.'
  }
}
