function hasSetChanged(previousValues = [], currentValues = []) {
  const previous = new Set(previousValues)
  const current = new Set(currentValues)

  if (previous.size !== current.size) {
    return true
  }

  for (const value of previous) {
    if (!current.has(value)) {
      return true
    }
  }

  return false
}

function daysBetween(start, end) {
  const diffMs = new Date(end).getTime() - new Date(start).getTime()
  return diffMs / (1000 * 60 * 60 * 24)
}

/**
 * Evaluate local-only risk by comparing the current snapshot to the user's last trusted snapshot.
 *
 * @param {{
 *   domain: string,
 *   policy: { isCryptoSensitive: boolean, isPinned: boolean },
 *   previousSnapshot: {
 *     ipAddresses?: string[],
 *     nameServers?: string[],
 *     cnameChain?: string[],
 *     tlsFingerprint?: string,
 *     trustedAt?: string
 *   } | null,
 *   currentSnapshot: {
 *     ipAddresses?: string[],
 *     nameServers?: string[],
 *     cnameChain?: string[],
 *     tlsFingerprint?: string,
 *     observedAt?: string
 *   }
 * }} input
 * @returns {{
 *   level: 'low' | 'review' | 'high',
 *   score: number,
 *   shouldBlock: boolean,
 *   summary: string,
 *   reasons: string[]
 * }}
 */
export function evaluateRisk({ policy, previousSnapshot, currentSnapshot }) {
  if (!previousSnapshot) {
    return {
      level: 'low',
      score: 0,
      shouldBlock: false,
      summary: 'No trusted version saved yet. Review this site before saving the current version.',
      reasons: []
    }
  }

  const reasons = []
  let score = 0

  if (hasSetChanged(previousSnapshot.ipAddresses, currentSnapshot.ipAddresses)) {
    reasons.push('IP address changed')
    score += 15
  }

  if (hasSetChanged(previousSnapshot.nameServers, currentSnapshot.nameServers)) {
    reasons.push('Name server changed')
    score += 30
  }

  if (hasSetChanged(previousSnapshot.cnameChain, currentSnapshot.cnameChain)) {
    reasons.push('CNAME route changed')
    score += 18
  }

  if (
    previousSnapshot.tlsFingerprint &&
    currentSnapshot.tlsFingerprint &&
    previousSnapshot.tlsFingerprint !== currentSnapshot.tlsFingerprint
  ) {
    reasons.push('TLS fingerprint changed')
    score += 35
  }

  const hasNetworkChange = reasons.length > 0

  if (hasNetworkChange) {
    if (policy.isPinned && policy.isCryptoSensitive) {
      reasons.push('Pinned crypto domain')
      score += 35
    } else if (policy.isPinned) {
      reasons.push('Pinned domain')
      score += 20
    } else if (policy.isCryptoSensitive) {
      reasons.push('Crypto-sensitive domain')
      score += 10
    }
  }

  if (previousSnapshot.trustedAt && currentSnapshot.observedAt) {
    const daysSinceTrust = daysBetween(previousSnapshot.trustedAt, currentSnapshot.observedAt)
    if (daysSinceTrust <= 7 && reasons.length > 0) {
      score += 10
    }
  }

  const level = score >= 70 ? 'high' : score >= 25 ? 'review' : 'low'

  return {
    level,
    score,
    shouldBlock: level === 'high',
    summary:
      level === 'high'
        ? 'This site looks different from the version you trusted before.'
        : level === 'review'
          ? 'Something changed here. Take a closer look before using this site.'
          : 'Only small changes were detected since your last trusted version.',
    reasons
  }
}
