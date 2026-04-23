export function buildTrustedSnapshot(snapshot) {
  const trustedAt = snapshot?.observedAt ?? new Date().toISOString()

  return {
    ...snapshot,
    trustedAt
  }
}

export function prepareTrustedSnapshot({ lastSnapshot, refreshedSnapshot, requireFreshSnapshot = false }) {
  if (refreshedSnapshot) {
    return buildTrustedSnapshot(refreshedSnapshot)
  }

  if (requireFreshSnapshot || !lastSnapshot) {
    return null
  }

  return buildTrustedSnapshot(lastSnapshot)
}

export function buildObservedDomainState({
  hostname,
  policy,
  existingState,
  currentSnapshot,
  risk,
  snapshotDiff
}) {
  const trustedSnapshot = existingState?.trustedSnapshot ?? null
  const hasTrustedSnapshot = Boolean(trustedSnapshot)

  return {
    domain: hostname,
    policy,
    risk: hasTrustedSnapshot
      ? risk
      : {
          level: 'low',
          shouldBlock: false,
          summary: 'No trusted version saved yet. Review this site before saving the current version.',
          reasons: []
        },
    snapshotDiff: hasTrustedSnapshot ? snapshotDiff : [],
    history: existingState?.history ?? [],
    firstSeenAt: existingState?.firstSeenAt ?? currentSnapshot.observedAt,
    lastSeenAt: currentSnapshot.observedAt,
    trustedSnapshot,
    lastSnapshot: currentSnapshot
  }
}
