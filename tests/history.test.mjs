import test from 'node:test'
import assert from 'node:assert/strict'

import { appendHistoryEntry, shouldRecordHistoryEntry } from '../src/lib/history.mjs'

test('caps history to the newest six entries', () => {
  let history = []

  for (let index = 0; index < 8; index += 1) {
    history = appendHistoryEntry(history, {
      kind: 'snapshot',
      observedAt: `2026-04-2${index}T08:00:00.000Z`,
      level: 'low',
      summary: `entry-${index}`,
      reasons: []
    })
  }

  assert.equal(history.length, 6)
  assert.equal(history[0].summary, 'entry-7')
  assert.equal(history[5].summary, 'entry-2')
})

test('does not record duplicate snapshot history when diff and level did not change', () => {
  const latestEntry = {
    kind: 'snapshot',
    observedAt: '2026-04-23T18:24:00.000Z',
    level: 'low',
    summary: 'Only small changes were detected since your last trusted version.',
    reasons: [],
    diff: []
  }

  const shouldRecord = shouldRecordHistoryEntry({
    latestEntry,
    nextEntry: {
      kind: 'snapshot',
      observedAt: '2026-04-23T18:25:00.000Z',
      level: 'low',
      summary: 'Only small changes were detected since your last trusted version.',
      reasons: [],
      diff: []
    }
  })

  assert.equal(shouldRecord, false)
})
