function sameValues(previousValues = [], currentValues = []) {
  const previous = [...previousValues].sort()
  const current = [...currentValues].sort()

  if (previous.length !== current.length) {
    return false
  }

  return previous.every((value, index) => value === current[index])
}

function compactList(values = []) {
  return values.filter(Boolean).join(', ')
}

/**
 * Build user-facing before-vs-now rows for changed snapshot fields.
 *
 * @param {{
 *   previousSnapshot?: {
 *     ipAddresses?: string[],
 *     nameServers?: string[],
 *     cnameChain?: string[],
 *     tlsFingerprint?: string | null
 *   } | null,
 *   currentSnapshot?: {
 *     ipAddresses?: string[],
 *     nameServers?: string[],
 *     cnameChain?: string[],
 *     tlsFingerprint?: string | null
 *   } | null
 * }} input
 * @returns {{ key: string, label: string, before: string, now: string }[]}
 */
export function buildSnapshotDiff({ previousSnapshot, currentSnapshot }) {
  if (!previousSnapshot || !currentSnapshot) {
    return []
  }

  const rows = []

  if (!sameValues(previousSnapshot.ipAddresses, currentSnapshot.ipAddresses)) {
    rows.push({
      key: 'ipAddresses',
      label: 'Server location',
      before: compactList(previousSnapshot.ipAddresses) || 'Unknown',
      now: compactList(currentSnapshot.ipAddresses) || 'Unknown'
    })
  }

  if (!sameValues(previousSnapshot.nameServers, currentSnapshot.nameServers)) {
    rows.push({
      key: 'nameServers',
      label: 'DNS provider',
      before: compactList(previousSnapshot.nameServers) || 'Unknown',
      now: compactList(currentSnapshot.nameServers) || 'Unknown'
    })
  }

  if (!sameValues(previousSnapshot.cnameChain, currentSnapshot.cnameChain)) {
    rows.push({
      key: 'cnameChain',
      label: 'Connection route',
      before: compactList(previousSnapshot.cnameChain) || 'Direct',
      now: compactList(currentSnapshot.cnameChain) || 'Direct'
    })
  }

  if ((previousSnapshot.tlsFingerprint ?? null) !== (currentSnapshot.tlsFingerprint ?? null)) {
    rows.push({
      key: 'tlsFingerprint',
      label: 'Site certificate',
      before: previousSnapshot.tlsFingerprint ?? 'Unknown',
      now: currentSnapshot.tlsFingerprint ?? 'Unknown'
    })
  }

  return rows
}
