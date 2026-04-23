import { getRegistrableDomain } from './domain-normalization.mjs'

const CRYPTO_TARGETS = [
  { id: 'uniswap', name: 'Uniswap', hostname: 'app.uniswap.org', category: 'dex', match: 'exact' },
  { id: 'aave', name: 'Aave', hostname: 'app.aave.com', category: 'lending', match: 'exact' },
  { id: 'ens', name: 'ENS', hostname: 'app.ens.domains', category: 'identity', match: 'exact' },
  { id: 'jupiter', name: 'Jupiter', hostname: 'jup.ag', category: 'dex', match: 'registrable' },
  { id: '1inch', name: '1inch', hostname: 'app.1inch.io', category: 'aggregator', match: 'exact' },
  { id: 'arbitrum-bridge', name: 'Arbitrum Bridge', hostname: 'bridge.arbitrum.io', category: 'bridge', match: 'exact' },
  { id: 'sushi', name: 'Sushi', hostname: 'app.sushi.com', category: 'dex', match: 'exact' },
  { id: 'balancer', name: 'Balancer', hostname: 'app.balancer.fi', category: 'dex', match: 'exact' },
  { id: 'curve', name: 'Curve', hostname: 'curve.fi', category: 'dex', match: 'registrable' },
  { id: 'compound', name: 'Compound', hostname: 'app.compound.finance', category: 'lending', match: 'exact' }
]

/**
 * Build local domain policy without any backend dependency.
 *
 * @param {{
 *   hostname?: string,
 *   registrableDomain?: string,
 *   domain?: string,
 *   pinnedDomains?: string[]
 * }} input
 * @returns {{
 *   isCryptoSensitive: boolean,
 *   isPinned: boolean,
 *   matchedTarget: null | { id: string, name: string, hostname: string, category: string, match: string }
 * }}
 */
export function buildDomainPolicy({ hostname, registrableDomain, domain, pinnedDomains = [] }) {
  const normalizedHostname = (hostname ?? domain ?? '').toLowerCase()
  const normalizedRegistrableDomain = (registrableDomain ?? domain ?? getRegistrableDomain(normalizedHostname)).toLowerCase()
  const matchedTarget = CRYPTO_TARGETS.find((target) => {
    if (target.match === 'exact') {
      return normalizedHostname === target.hostname
    }

    return normalizedRegistrableDomain === getRegistrableDomain(target.hostname)
  }) ?? null

  return {
    isCryptoSensitive: Boolean(matchedTarget),
    isPinned: pinnedDomains.includes(normalizedRegistrableDomain),
    pinnedScope: pinnedDomains.includes(normalizedRegistrableDomain) ? normalizedRegistrableDomain : null,
    matchedTarget
  }
}

export function getBuiltinCryptoDomains() {
  return CRYPTO_TARGETS.map((target) => target.hostname)
}
