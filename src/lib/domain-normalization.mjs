import { getDomain } from '../vendor/tldts/index.esm.min.js'

/**
 * Extract a registrable domain using the Public Suffix List, including
 * private suffixes such as github.io and vercel.app.
 *
 * @param {string} hostname
 * @returns {string}
 */
export function getRegistrableDomain(hostname) {
  const normalized = String(hostname).toLowerCase()
  return getDomain(normalized, { allowPrivateDomains: true }) ?? normalized
}
