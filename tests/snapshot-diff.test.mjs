import test from 'node:test'
import assert from 'node:assert/strict'

import { buildSnapshotDiff } from '../src/lib/snapshot-diff.mjs'

test('builds before-vs-now diff rows for changed snapshot fields', () => {
  const diff = buildSnapshotDiff({
    previousSnapshot: {
      ipAddresses: ['104.18.10.1'],
      nameServers: ['ns1.cloudflare.com'],
      tlsFingerprint: 'old-cert'
    },
    currentSnapshot: {
      ipAddresses: ['185.221.44.10'],
      nameServers: ['ns1.fake-host.net'],
      tlsFingerprint: 'new-cert'
    }
  })

  assert.deepEqual(diff, [
    {
      key: 'ipAddresses',
      label: 'Server location',
      before: '104.18.10.1',
      now: '185.221.44.10'
    },
    {
      key: 'nameServers',
      label: 'DNS provider',
      before: 'ns1.cloudflare.com',
      now: 'ns1.fake-host.net'
    },
    {
      key: 'tlsFingerprint',
      label: 'Site certificate',
      before: 'old-cert',
      now: 'new-cert'
    }
  ])
})

test('returns empty diff when snapshots match', () => {
  const diff = buildSnapshotDiff({
    previousSnapshot: {
      ipAddresses: ['192.0.2.10'],
      nameServers: ['ns1.example.net'],
      tlsFingerprint: 'same-cert'
    },
    currentSnapshot: {
      ipAddresses: ['192.0.2.10'],
      nameServers: ['ns1.example.net'],
      tlsFingerprint: 'same-cert'
    }
  })

  assert.deepEqual(diff, [])
})
