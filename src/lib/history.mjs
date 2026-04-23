const HISTORY_LIMIT = 6

/**
 * Keep the newest history entries first and cap the list to a fixed limit.
 *
 * @template T
 * @param {T[]} history
 * @param {T} entry
 * @returns {T[]}
 */
export function appendHistoryEntry(history, entry) {
  return [entry, ...history].slice(0, HISTORY_LIMIT)
}

/**
 * Skip writing identical snapshot history on repeated refreshes.
 *
 * @param {{ latestEntry?: any, nextEntry: any }} input
 * @returns {boolean}
 */
export function shouldRecordHistoryEntry({ latestEntry, nextEntry }) {
  if (!latestEntry) {
    return true
  }

  if (latestEntry.kind !== nextEntry.kind) {
    return true
  }

  if (latestEntry.kind !== 'snapshot') {
    return true
  }

  return JSON.stringify({
    level: latestEntry.level,
    summary: latestEntry.summary,
    reasons: latestEntry.reasons,
    diff: latestEntry.diff
  }) !== JSON.stringify({
    level: nextEntry.level,
    summary: nextEntry.summary,
    reasons: nextEntry.reasons,
    diff: nextEntry.diff
  })
}
