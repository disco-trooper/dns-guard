/**
 * Extract the most useful stable certificate fingerprint from Chrome's webRequest securityInfo payload.
 *
 * @param {{
 *   certificates?: Array<{
 *     fingerprint?: {
 *       sha256?: string
 *     }
 *   }>
 * } | null | undefined} securityInfo
 * @returns {string | null}
 */
export function extractTlsFingerprint(securityInfo) {
  const fingerprint = securityInfo?.certificates?.[0]?.fingerprint?.sha256
  return fingerprint ?? null
}
