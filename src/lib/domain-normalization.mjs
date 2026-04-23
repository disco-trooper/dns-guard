const MULTI_LABEL_SUFFIXES = [
  'co.uk',
  'org.uk',
  'com.au',
  'net.au',
  'co.jp',
  'com.br'
]

/**
 * Extract a registrable domain using a small local suffix list.
 *
 * @param {string} hostname
 * @returns {string}
 */
export function getRegistrableDomain(hostname) {
  const normalized = String(hostname).toLowerCase()
  const parts = normalized.split('.').filter(Boolean)

  if (parts.length <= 2) {
    return normalized
  }

  const suffix = parts.slice(-2).join('.')
  if (MULTI_LABEL_SUFFIXES.includes(suffix) && parts.length >= 3) {
    return parts.slice(-3).join('.')
  }

  return parts.slice(-2).join('.')
}
