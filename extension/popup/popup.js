const elements = {
  heroCopy: document.getElementById('hero-copy'),
  overviewTab: document.getElementById('overview-tab'),
  settingsTab: document.getElementById('settings-tab'),
  overviewView: document.getElementById('overview-view'),
  settingsView: document.getElementById('settings-view'),
  domain: document.getElementById('domain'),
  riskPill: document.getElementById('risk-pill'),
  summary: document.getElementById('summary'),
  reasons: document.getElementById('reasons'),
  explainCard: document.getElementById('explain-card'),
  explanations: document.getElementById('explanations'),
  diffCard: document.getElementById('diff-card'),
  diffRows: document.getElementById('diff-rows'),
  certificateNote: document.getElementById('certificate-note'),
  baseline: document.getElementById('baseline'),
  policyCopy: document.getElementById('policy-copy'),
  tlsSummary: document.getElementById('tls-summary'),
  tlsPill: document.getElementById('tls-pill'),
  capabilityList: document.getElementById('capability-list'),
  historyCard: document.getElementById('history-card'),
  historyList: document.getElementById('history-list'),
  pinButton: document.getElementById('pin-button'),
  trustButton: document.getElementById('trust-button')
}

let currentState = null
let activeTabId = null

setupStaticEventListeners()

bootstrap().catch((error) => {
  console.error('[DNS Guard popup] failed to bootstrap', error)
  renderUnsupported('DNS Guard could not load for this tab.', {
    heroCopy: 'DNS Guard could not finish loading for this HTTPS tab.'
  })
})

async function bootstrap() {
  renderLoadingState()

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  activeTabId = tab?.id ?? null

  if (!tab?.url || !tab.url.startsWith('https://')) {
    renderUnsupported('Open a HTTPS site to inspect it.')
    return
  }

  currentState = await chrome.runtime.sendMessage({
    type: 'dns-guard:get-state',
    url: tab.url,
    tabId: activeTabId
  })

  if (!currentState?.ok) {
    renderUnsupported('DNS Guard could not inspect this tab.', {
      heroCopy: 'DNS Guard could not inspect this HTTPS tab right now.'
    })
    return
  }

  renderState(currentState)

  elements.pinButton.addEventListener('click', onTogglePin)
  elements.trustButton.addEventListener('click', onTrustDomain)
}

function renderState(state) {
  const isPinned = Boolean(state.policy?.isPinned)
  const hasTrustedVersion = Boolean(state.snapshot?.trustedSnapshot?.observedAt)

  elements.domain.textContent = state.domain
  elements.heroCopy.textContent = getHeroCopy({
    isSupported: state.isSupported,
    isPinned,
    hasTrustedVersion
  })
  elements.summary.textContent = state.risk.summary
  elements.policyCopy.textContent = describePolicy(state.policy)
  elements.baseline.textContent = state.snapshot?.trustedSnapshot?.observedAt
    ? `Trusted version saved ${formatDate(state.snapshot.trustedSnapshot.observedAt)}.`
    : 'No trusted version saved yet for this host.'
  elements.pinButton.disabled = false
  elements.pinButton.textContent = isPinned ? 'Stop Monitoring Domain' : 'Monitor Domain'
  elements.trustButton.disabled = !state.isSupported
  elements.trustButton.textContent = hasTrustedVersion ? 'Update Trusted Version' : 'Save as Trusted'

  renderRiskPill(state.risk.level)
  renderReasons(state.risk.reasons ?? [])
  renderExplanations(state.risk.reasons ?? [])
  renderDiffRows(state.snapshotDiff ?? [], state.snapshot)
  renderTlsCapability(state.tlsCapability)
  renderHistory(state.history ?? [])
}

function getHeroCopy({ isSupported, isPinned, hasTrustedVersion }) {
  if (!isSupported) {
    return 'This domain is not being monitored right now.'
  }

  if (hasTrustedVersion) {
    return 'Checks this host using data stored only on this device.'
  }

  if (isPinned) {
    return 'Monitoring is already on for this domain. Save a trusted version for this host before you use it.'
  }

  return 'Turn on monitoring and save a trusted version before you use this site.'
}

function renderUnsupported(summary, options = {}) {
  elements.heroCopy.textContent = options.heroCopy ?? 'DNS Guard only checks secure HTTPS pages.'
  elements.domain.textContent = 'Unsupported'
  elements.summary.textContent = summary
  elements.policyCopy.textContent = 'No monitoring rules are active for this host.'
  elements.baseline.textContent = 'No trusted version saved yet.'
  renderRiskPill('low', 'Waiting')
  renderReasons([])
  renderExplanations([])
  renderDiffRows([], null)
  renderTlsCapability(null)
  elements.historyCard.hidden = true
  elements.historyList.replaceChildren()
  elements.pinButton.disabled = true
  elements.trustButton.disabled = true
}

function renderRiskPill(level, label = getRiskLabel(level)) {
  elements.riskPill.className = `risk-pill ${level}`
  elements.riskPill.textContent = label
}

function renderReasons(reasons) {
  elements.reasons.replaceChildren()

  for (const reason of reasons) {
    const tag = document.createElement('div')
    tag.className = 'tag'
    tag.textContent = formatReason(reason)
    elements.reasons.appendChild(tag)
  }
}

function renderExplanations(reasons) {
  elements.explanations.replaceChildren()

  const items = reasons
    .map((reason) => getReasonExplanation(reason))
    .filter(Boolean)

  elements.explainCard.hidden = items.length === 0

  for (const item of items) {
    const row = document.createElement('div')
    row.className = 'explanation'

    const title = document.createElement('strong')
    title.textContent = item.title

    const body = document.createElement('span')
    body.textContent = item.body

    row.append(title, body)
    elements.explanations.appendChild(row)
  }
}

function renderDiffRows(rows, snapshot) {
  elements.diffRows.replaceChildren()
  elements.diffCard.hidden = rows.length === 0
  renderCertificateNote(rows, snapshot)

  for (const rowData of rows) {
    const row = document.createElement('div')
    row.className = 'diff-row'

    const title = document.createElement('strong')
    title.textContent = rowData.label

    const values = document.createElement('div')
    values.className = 'diff-values'

    const before = createDiffValue('Before', rowData.before)
    const now = createDiffValue('Now', rowData.now)

    values.append(before, now)
    row.append(title, values)
    elements.diffRows.appendChild(row)
  }
}

async function onTogglePin() {
  if (!currentState?.domain) {
    return
  }

  const previousLabel = elements.pinButton.textContent
  elements.pinButton.disabled = true

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'dns-guard:toggle-pin',
      domain: currentState.domain,
      tabId: activeTabId
    })

    if (!response?.ok) {
      throw new Error(response?.error ?? 'Pin toggle failed.')
    }

    currentState = await chrome.runtime.sendMessage({
      type: 'dns-guard:get-state',
      url: `https://${currentState.domain}/`,
      tabId: activeTabId
    })

    if (!currentState?.ok) {
      throw new Error(currentState?.error ?? 'Failed to refresh DNS Guard state.')
    }

    renderState(currentState)
  } catch (error) {
    console.error('[DNS Guard popup] failed to toggle monitoring', error)
    elements.pinButton.disabled = false
    elements.pinButton.textContent = previousLabel
    elements.summary.textContent = 'Could not update monitoring for this domain.'
  }
}

async function onTrustDomain() {
  if (!currentState?.domain) {
    return
  }

  const previousLabel = elements.trustButton.textContent
  elements.trustButton.disabled = true
  const savingTimer = setTimeout(() => {
    elements.trustButton.textContent = 'Saving...'
  }, 220)

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'dns-guard:trust-domain',
      domain: currentState.domain,
      tabId: activeTabId
    })

    if (!response?.ok) {
      throw new Error(response?.error ?? 'Trust action failed.')
    }

    currentState = await chrome.runtime.sendMessage({
      type: 'dns-guard:get-state',
      url: `https://${currentState.domain}/`,
      tabId: activeTabId
    })

    if (!currentState?.ok) {
      throw new Error(currentState?.error ?? 'Failed to refresh DNS Guard state.')
    }

    if (!currentState.snapshot?.trustedSnapshot?.observedAt) {
      throw new Error('Trusted snapshot was not persisted.')
    }

    renderState(currentState)
    elements.summary.textContent = 'Current version saved as trusted.'
    elements.trustButton.textContent = 'Saved'
    setTimeout(() => {
      if (elements.trustButton.textContent === 'Saved') {
        elements.trustButton.textContent = 'Update Trusted Version'
      }
    }, 1200)
  } catch (error) {
    console.error('[DNS Guard popup] failed to trust current version', error)
    elements.summary.textContent = 'Could not save the current version as trusted.'
    elements.trustButton.disabled = false
    elements.trustButton.textContent = previousLabel
  } finally {
    clearTimeout(savingTimer)
  }
}

function describePolicy(policy) {
  if (!policy) {
    return 'No monitoring rules are available for this domain.'
  }

  if (policy.isPinned && policy.isCryptoSensitive) {
    return 'Monitoring is on for this domain, including its subdomains. Larger changes can trigger a hard stop.'
  }

  if (policy.isPinned) {
    return 'Monitoring is on for this domain, including its subdomains, so DNS Guard checks matching hosts on every visit.'
  }

  if (policy.isCryptoSensitive) {
    return 'This domain matches the built-in crypto-sensitive list, but monitoring is off until you turn it on.'
  }

  return 'Monitoring is off for this domain.'
}

function getRiskLabel(level) {
  switch (level) {
    case 'high':
      return 'Hard Stop'
    case 'review':
      return 'Take A Look'
    case 'low':
    default:
      return 'All Clear'
  }
}

function formatReason(reason) {
  switch (reason) {
    case 'IP address changed':
      return 'Server location changed'
    case 'Name server changed':
      return 'DNS provider changed'
    case 'CNAME route changed':
      return 'Connection route changed'
    case 'TLS fingerprint changed':
      return 'Site certificate changed'
    case 'Pinned crypto domain':
      return 'High-value crypto site'
    case 'Pinned domain':
      return 'Always-monitored site'
    case 'Crypto-sensitive domain':
      return 'Crypto-sensitive site'
    default:
      return reason
  }
}

function getReasonExplanation(reason) {
  switch (reason) {
    case 'IP address changed':
      return {
        title: 'The site is being served from a different place.',
        body: 'That can be harmless, but on a sensitive site it is worth pausing because the destination behind the domain is not the same as before.'
      }
    case 'Name server changed':
      return {
        title: 'The domain is using a different DNS provider.',
        body: 'DNS decides where a domain points. A provider change can be legitimate, but it is also one of the signals worth checking during phishing or takeover scenarios.'
      }
    case 'CNAME route changed':
      return {
        title: 'The site is reaching users through a different route.',
        body: 'That means the domain is now being forwarded through different infrastructure than before, which is worth reviewing on a sensitive site.'
      }
    case 'TLS fingerprint changed':
      return {
        title: 'The site is presenting a different certificate.',
        body: 'Certificates change over time, but together with other changes this can mean the site is not being served the same way as before.'
      }
    case 'Pinned crypto domain':
      return {
        title: 'You marked this as a high-priority crypto site.',
        body: 'DNS Guard is intentionally stricter here because mistakes on wallet, bridge, or exchange sites can be costly.'
      }
    case 'Pinned domain':
      return {
        title: 'You asked DNS Guard to keep a closer eye on this domain and its subdomains.',
        body: 'That means even smaller changes are surfaced more clearly so you can review them before interacting.'
      }
    case 'Crypto-sensitive domain':
      return {
        title: 'This site matches the built-in crypto-sensitive list.',
        body: 'If you turn monitoring on, DNS Guard will treat changes here more carefully because crypto targets are often abused in takeover attacks.'
      }
    default:
      return null
  }
}

function formatDate(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value))
}

function createDiffValue(label, value) {
  const box = document.createElement('div')
  box.className = 'diff-value'

  const heading = document.createElement('em')
  heading.textContent = label

  const content = document.createElement('span')
  content.textContent = value

  box.append(heading, content)
  return box
}

function renderTlsCapability(tlsCapability) {
  const capability = tlsCapability ?? {
    isSupported: false,
    label: 'Checking',
    summary: 'DNS Guard has not determined browser support yet.'
  }

  elements.tlsPill.className = `support-pill ${capability.isSupported ? 'on' : 'off'}`
  elements.tlsPill.textContent = capability.label
  elements.tlsSummary.textContent = capability.summary

  elements.capabilityList.replaceChildren()

  if (tlsCapability === null) {
    elements.capabilityList.appendChild(createLoadingState())
    return
  }

  const items = buildCapabilityItems(capability.isSupported)

  for (const item of items) {
    const row = document.createElement('div')
    row.className = 'capability-item'

    const title = document.createElement('strong')
    title.textContent = item.title

    const body = document.createElement('span')
    body.textContent = item.body

    row.append(title, body)
    elements.capabilityList.appendChild(row)
  }
}

function renderHistory(history) {
  elements.historyList.replaceChildren()

  if (history.length === 0) {
    elements.historyCard.hidden = false
    elements.historyList.appendChild(createEmptyState(
      'Nothing notable yet.',
      'Changes and trust actions for this site will appear here when DNS Guard has something worth recording.'
    ))
    return
  }

  elements.historyCard.hidden = false

  for (const item of history) {
    const row = document.createElement('div')
    row.className = 'history-item'

    const line = document.createElement('div')
    line.className = 'history-row'

    const copy = document.createElement('div')
    copy.className = 'history-copy'

    const title = document.createElement('strong')
    title.textContent = item.kind === 'trust' ? 'Trusted version updated' : item.summary

    const detail = document.createElement('span')
    const diffSummary = item.diff?.length ? ` • ${item.diff.map((row) => row.label).join(', ')}` : ''
    detail.textContent = `${formatDate(item.observedAt)}${item.reasons?.length ? ` • ${item.reasons.map(formatReason).join(' • ')}` : ''}${diffSummary}`

    const pill = document.createElement('div')
    pill.className = 'mini-pill'
    pill.textContent = item.kind === 'trust' ? 'Trusted' : getRiskLabel(item.level)

    copy.append(title, detail)
    line.append(copy, pill)
    row.appendChild(line)
    elements.historyList.appendChild(row)
  }
}

function buildCapabilityItems(isSupported) {
  return [
    {
      title: 'DNS changes are checked.',
      body: 'DNS Guard compares the site’s current DNS path with the trusted version saved on this device.'
    },
    {
      title: 'Pinned sites get stronger warnings.',
      body: 'When monitoring is on, unexpected changes to DNS providers, routes, or server locations are surfaced more clearly.'
    },
    {
      title: isSupported ? 'Certificate fingerprints are checked.' : 'Certificate fingerprints are unavailable.',
      body: isSupported
        ? 'Chrome is exposing TLS certificate details, so DNS Guard can compare the site certificate with your trusted version.'
        : 'Chrome is not exposing TLS certificate details, so DNS Guard is comparing DNS signals only.'
    },
    {
      title: 'Trusted versions stay local.',
      body: 'Everything is compared against versions you save in this browser, without any backend or shared feed.'
    }
  ]
}

function setView(view) {
  const isOverview = view === 'overview'

  elements.overviewView.hidden = !isOverview
  elements.settingsView.hidden = isOverview
  elements.overviewTab.classList.toggle('is-active', isOverview)
  elements.settingsTab.classList.toggle('is-active', !isOverview)
}

function setupStaticEventListeners() {
  elements.overviewTab.addEventListener('click', () => setView('overview'))
  elements.settingsTab.addEventListener('click', () => setView('settings'))
}

function renderLoadingState() {
  elements.historyCard.hidden = false
  elements.historyList.replaceChildren(createLoadingState())
  elements.capabilityList.replaceChildren(createLoadingState())
}

function createEmptyState(title, body) {
  const box = document.createElement('div')
  box.className = 'empty-state'

  const heading = document.createElement('strong')
  heading.textContent = title

  const copy = document.createElement('span')
  copy.textContent = body

  box.append(heading, copy)
  return box
}

function createLoadingState() {
  const box = document.createElement('div')
  box.className = 'loading-state'

  for (const size of ['long', 'medium', 'short']) {
    const line = document.createElement('div')
    line.className = `loading-line ${size}`
    box.appendChild(line)
  }

  return box
}

function renderCertificateNote(rows, snapshot) {
  const shouldShow =
    rows.length > 0 &&
    hasNetworkDiff(rows) &&
    !hasCertificateDiff(rows) &&
    !snapshot?.lastSnapshot?.tlsFingerprint

  elements.certificateNote.hidden = !shouldShow

  if (shouldShow) {
    elements.certificateNote.textContent =
      'Certificate details are unavailable in this Chrome version, so this comparison is based on DNS changes only.'
    return
  }

  elements.certificateNote.textContent = ''
}

function hasNetworkDiff(rows) {
  return rows.some((row) => row.key === 'ipAddresses' || row.key === 'nameServers')
}

function hasCertificateDiff(rows) {
  return rows.some((row) => row.key === 'tlsFingerprint')
}
