import { buildObservedDomainState, prepareTrustedSnapshot } from '../../src/lib/domain-state.mjs'
import { buildDomainPolicy } from '../../src/lib/domain-policy.mjs'
import { getRegistrableDomain } from '../../src/lib/domain-normalization.mjs'
import { appendHistoryEntry, shouldRecordHistoryEntry } from '../../src/lib/history.mjs'
import { evaluateRisk } from '../../src/lib/risk-engine.mjs'
import { buildSnapshotDiff } from '../../src/lib/snapshot-diff.mjs'
import { STORAGE_KEYS } from '../../src/lib/storage-keys.mjs'
import { buildTlsCapabilityStatus } from '../../src/lib/tls-capability.mjs'
import { getTlsListenerRegistrationIssue } from '../../src/lib/tls-listener-support.mjs'
import { extractTlsFingerprint } from '../../src/lib/tls-security.mjs'

const DOH_RESOLVER_URL = 'https://cloudflare-dns.com/dns-query'
const ENABLE_TLS_SECURITY_INFO = false
const latestTlsByTab = new Map()
let securityInfoAvailable = false

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  await inspectTabById(tabId).catch(() => {})
})

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete' || !tab.url) {
    return
  }

  await inspectTabById(tabId).catch(() => {})
})

if (ENABLE_TLS_SECURITY_INFO) {
  registerTlsListener()
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender)
    .then(sendResponse)
    .catch((error) => {
      console.error('[DNS Guard] message handler failed', error)
      sendResponse({ ok: false, error: String(error) })
    })

  return true
})

async function handleMessage(message, sender) {
  switch (message?.type) {
    case 'dns-guard:get-state':
      return getStateForUrl(message.url, message.tabId ?? sender.tab?.id ?? null)
    case 'dns-guard:toggle-pin':
      return togglePinnedDomain(message.domain, message.tabId ?? sender.tab?.id ?? null)
    case 'dns-guard:trust-domain':
      return trustDomain(message.domain, message.tabId ?? sender.tab?.id ?? null)
    case 'dns-guard:dismiss-warning':
      return dismissWarningForTab(sender.tab?.id, message.domain)
    default:
      return { ok: false, error: 'Unknown message type.' }
  }
}

async function inspectTabById(tabId) {
  const tab = await chrome.tabs.get(tabId)

  if (!tab.url || !tab.url.startsWith('https://')) {
    return
  }

  const state = await getStateForUrl(tab.url, tabId)
  if (!state.ok) {
    return
  }

  await chrome.tabs.sendMessage(tabId, {
    type: 'dns-guard:state-updated',
    state
  }).catch(() => {})
}

async function getStateForUrl(url, tabId = null) {
  const parsedUrl = new URL(url)
  const hostname = parsedUrl.hostname.toLowerCase()
  const registrableDomain = getRegistrableDomain(hostname)
  const pinnedDomains = await readPinnedDomains()
  const policy = buildDomainPolicy({ hostname, registrableDomain, pinnedDomains })
  const shouldInspect = policy.isPinned

  if (!shouldInspect) {
    return {
      ok: true,
      domain: hostname,
      isSupported: false,
      policy,
      pinnedDomains,
      snapshot: null,
      tlsCapability: buildTlsCapabilityStatus({
        securityInfoAvailable
      }),
      risk: {
        level: 'low',
        shouldBlock: false,
        summary: 'This domain is not currently monitored by DNS Guard.',
        reasons: []
      }
    }
  }

  const domainStates = await readDomainStates()
  const existingState = domainStates[hostname] ?? null
  const currentSnapshot = await createSnapshot(hostname, tabId)
  const previousSnapshot = existingState?.trustedSnapshot ?? null
  const risk = evaluateRisk({
    domain: hostname,
    policy,
    previousSnapshot,
    currentSnapshot
  })
  const snapshotDiff = buildSnapshotDiff({
    previousSnapshot,
    currentSnapshot
  })

  domainStates[hostname] = buildObservedDomainState({
    hostname,
    policy,
    existingState,
    currentSnapshot,
    risk,
    snapshotDiff
  })

  if (shouldAppendSnapshotHistory(existingState, currentSnapshot, domainStates[hostname].risk)) {
    const nextHistoryEntry = {
      kind: 'snapshot',
      observedAt: currentSnapshot.observedAt,
      level: domainStates[hostname].risk.level,
      summary: domainStates[hostname].risk.summary,
      reasons: domainStates[hostname].risk.reasons,
      diff: domainStates[hostname].snapshotDiff
    }

    if (shouldRecordHistoryEntry({
      latestEntry: domainStates[hostname].history[0],
      nextEntry: nextHistoryEntry
    })) {
      domainStates[hostname].history = appendHistoryEntry(domainStates[hostname].history, nextHistoryEntry)
    }
  }

  await writeDomainStates(domainStates)

  return {
    ok: true,
    domain: hostname,
    isSupported: true,
    policy,
    pinnedDomains,
    snapshot: domainStates[hostname],
    snapshotDiff: domainStates[hostname].snapshotDiff,
    history: domainStates[hostname].history,
    risk: domainStates[hostname].risk,
    tlsCapability: buildTlsCapabilityStatus({
      securityInfoAvailable
    })
  }
}

async function togglePinnedDomain(domain, tabId = null) {
  const pinnedDomains = await readPinnedDomains()
  const pinnedScope = getRegistrableDomain(domain)
  const nextPinnedDomains = pinnedDomains.includes(pinnedScope)
    ? pinnedDomains.filter((value) => value !== pinnedScope)
    : [...pinnedDomains, pinnedScope].sort()

  await writePinnedDomains(nextPinnedDomains)

  if (Number.isInteger(tabId)) {
    const tab = await chrome.tabs.get(tabId).catch(() => null)

    if (tab?.url?.startsWith('https://')) {
      const state = await getStateForUrl(tab.url, tabId).catch(() => null)

      if (state?.ok) {
        await chrome.tabs.sendMessage(tabId, {
          type: 'dns-guard:state-updated',
          state
        }).catch(() => {})
      }
    }
  }

  return {
    ok: true,
    pinnedDomains: nextPinnedDomains
  }
}

async function trustDomain(domain, tabId = null) {
  const domainStates = await readDomainStates()
  const existingState = domainStates[domain]

  if (!existingState?.lastSnapshot) {
    return { ok: false, error: 'No snapshot is available for this domain yet.' }
  }

  let refreshedSnapshot = null

  if (Number.isInteger(tabId)) {
    try {
      refreshedSnapshot = await createSnapshot(domain, tabId)
    } catch (error) {
      console.warn('[DNS Guard] failed to refresh snapshot while trusting domain', error)
      return { ok: false, error: 'Could not verify the current network state before saving trust.' }
    }
  }

  const trustedSnapshot = prepareTrustedSnapshot({
    lastSnapshot: existingState.lastSnapshot,
    refreshedSnapshot,
    requireFreshSnapshot: Number.isInteger(tabId)
  })

  if (!trustedSnapshot) {
    return { ok: false, error: 'No verified snapshot is available to trust yet.' }
  }

  domainStates[domain] = {
    ...existingState,
    trustedSnapshot,
    lastSnapshot: trustedSnapshot,
    snapshotDiff: [],
    history: appendHistoryEntry(existingState.history ?? [], {
      kind: 'trust',
      observedAt: trustedSnapshot.observedAt,
      level: 'low',
      summary: 'You saved this version as trusted.',
      reasons: [],
      diff: []
    }),
    risk: {
      level: 'low',
      shouldBlock: false,
      summary: 'Current version saved as trusted.',
      reasons: []
    }
  }

  await writeDomainStates(domainStates)

  return { ok: true }
}

async function dismissWarningForTab(tabId, domain) {
  if (!tabId) {
    return { ok: false, error: 'No active tab.' }
  }

  await chrome.tabs.sendMessage(tabId, {
    type: 'dns-guard:hide-overlay',
    domain
  }).catch(() => {})

  return { ok: true }
}

async function createSnapshot(domain, tabId) {
  const [aRecords, aaaaRecords, nsRecords, cnameRecords] = await Promise.all([
    resolveDns(domain, 'A'),
    resolveDns(domain, 'AAAA'),
    resolveDns(domain, 'NS'),
    resolveDns(domain, 'CNAME')
  ])

  const latestTls = Number.isInteger(tabId) ? latestTlsByTab.get(tabId) : null

  return {
    ipAddresses: [...aRecords, ...aaaaRecords],
    nameServers: nsRecords,
    cnameChain: cnameRecords,
    tlsFingerprint: latestTls?.domain === domain ? latestTls.tlsFingerprint : null,
    observedAt: new Date().toISOString()
  }
}

async function resolveDns(domain, type) {
  const response = await fetch(`${DOH_RESOLVER_URL}?name=${encodeURIComponent(domain)}&type=${type}`, {
    headers: {
      accept: 'application/dns-json'
    }
  })

  if (!response.ok) {
    throw new Error(`DoH lookup failed for ${domain} (${type})`)
  }

  const payload = await response.json()
  return (payload.Answer ?? [])
    .map((answer) => String(answer.data).replace(/\.$/, ''))
    .filter(Boolean)
}

async function readPinnedDomains() {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.pinnedDomains)
  const rawPinnedDomains = stored[STORAGE_KEYS.pinnedDomains] ?? []
  const normalizedPinnedDomains = [...new Set(
    rawPinnedDomains
      .map((value) => getRegistrableDomain(String(value).toLowerCase()))
      .filter(Boolean)
  )].sort()

  if (
    rawPinnedDomains.length !== normalizedPinnedDomains.length ||
    rawPinnedDomains.some((value, index) => value !== normalizedPinnedDomains[index])
  ) {
    await writePinnedDomains(normalizedPinnedDomains)
  }

  return normalizedPinnedDomains
}

async function writePinnedDomains(pinnedDomains) {
  await chrome.storage.local.set({
    [STORAGE_KEYS.pinnedDomains]: pinnedDomains
  })
}

async function readDomainStates() {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.domainStates)
  return stored[STORAGE_KEYS.domainStates] ?? {}
}

async function writeDomainStates(domainStates) {
  await chrome.storage.local.set({
    [STORAGE_KEYS.domainStates]: domainStates
  })
}

function shouldAppendSnapshotHistory(existingState, currentSnapshot, risk) {
  const latestEntry = existingState?.history?.[0]
  const sameObservation = latestEntry?.kind === 'snapshot' && latestEntry.observedAt === currentSnapshot.observedAt

  if (sameObservation) {
    return false
  }

  return risk.reasons.length > 0 || !existingState?.trustedSnapshot
}

function registerTlsListener() {
  try {
    chrome.webRequest.onHeadersReceived.addListener(
      async (details) => {
        if (details.type !== 'main_frame' || details.tabId < 0 || !details.url.startsWith('https://')) {
          return
        }

        const hostname = new URL(details.url).hostname.toLowerCase()
        const tlsFingerprint = extractTlsFingerprint(details.securityInfo)
        securityInfoAvailable = true

        latestTlsByTab.set(details.tabId, {
          domain: hostname,
          tlsFingerprint,
          observedAt: new Date().toISOString()
        })

        await inspectTabById(details.tabId).catch((error) => {
          console.error('[DNS Guard] failed to inspect tab after securityInfo', error)
        })
      },
      {
        urls: ['https://*/*'],
        types: ['main_frame']
      },
      ['responseHeaders', 'securityInfo']
    )
  } catch (error) {
    if (getTlsListenerRegistrationIssue(error) === 'developer-flag-required') {
      console.info('[DNS Guard] TLS securityInfo is unavailable; continuing in DNS-only mode.')
      return
    }

    console.warn('[DNS Guard] TLS securityInfo listener unavailable', error)
  }
}
